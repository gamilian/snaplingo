use crate::application::providers::common::Provider;
use crate::application::providers::translation::TranslationProvider;
use crate::application::providers::{
    merge_prompt_strategy_config, render_translation_system_prompt, ProviderConfigStore,
    ProviderPromptStrategy,
};
use crate::application::providers::{LLMClient, LLMOptions, LLMRequest, ReasoningLevel};
use crate::domain::translation::{TranslationRequest, TranslationResult};
use crate::Result;
use async_trait::async_trait;
use std::sync::Arc;
use std::time::Duration;
use tokio::sync::{Mutex, Semaphore};
use tokio::task::JoinSet;

#[derive(Clone, Debug)]
pub struct LLMTranslationSettings {
    pub rich_text_translation: bool,
    pub max_requests_per_second: u32,
    pub concurrency: u32,
    pub max_paragraphs_per_batch: u32,
    pub temperature: f32,
}

impl Default for LLMTranslationSettings {
    fn default() -> Self {
        Self {
            rich_text_translation: false,
            max_requests_per_second: 2,
            concurrency: 2,
            max_paragraphs_per_batch: 10,
            temperature: 0.2,
        }
    }
}

/// LLM-based translation provider.
///
/// Uses LLM APIs (OpenAI/Anthropic/Gemini) for translation.
pub struct LLMTranslationProvider {
    llm_client: Arc<dyn LLMClient>,
    id: String,
    name: String,
    reasoning_level: Option<ReasoningLevel>,
    prompt_strategy: ProviderPromptStrategy,
    config_store: Arc<dyn ProviderConfigStore>,
    settings: LLMTranslationSettings,
    concurrency_gate: Arc<Semaphore>,
    request_started_at: Arc<Mutex<Option<tokio::time::Instant>>>,
}

impl LLMTranslationProvider {
    pub fn new(
        llm_client: Arc<dyn LLMClient>,
        id: String,
        name: String,
        reasoning_level: Option<ReasoningLevel>,
        prompt_strategy: ProviderPromptStrategy,
        config_store: Arc<dyn ProviderConfigStore>,
    ) -> Self {
        Self {
            llm_client,
            id,
            name,
            reasoning_level,
            prompt_strategy,
            config_store,
            concurrency_gate: Arc::new(Semaphore::new(
                LLMTranslationSettings::default().concurrency as usize,
            )),
            settings: LLMTranslationSettings::default(),
            request_started_at: Arc::new(Mutex::new(None)),
        }
    }

    pub fn with_execution_settings(mut self, settings: LLMTranslationSettings) -> Self {
        self.concurrency_gate = Arc::new(Semaphore::new(settings.concurrency as usize));
        self.settings = settings;
        self
    }

    fn system_prompt(&self, request: &TranslationRequest) -> String {
        let config = self.config_store.load_translation_prompt_strategies().ok();
        let config = merge_prompt_strategy_config(config);

        let prompt =
            render_translation_system_prompt(&config.strategies, &self.prompt_strategy, request);
        if self.settings.rich_text_translation {
            format!(
                "{prompt}\nThe input may contain HTML or Markdown rich text. Translate only human-readable text and preserve all tags, attributes, links, code, placeholders, and document structure exactly. Return the same rich-text format, with no commentary."
            )
        } else {
            prompt
        }
    }
}

impl Provider for LLMTranslationProvider {
    fn id(&self) -> &str {
        &self.id
    }

    fn name(&self) -> &str {
        &self.name
    }

    fn is_configured(&self) -> bool {
        true
    }

    fn requires_api_key(&self) -> bool {
        true
    }
}

#[async_trait]
impl TranslationProvider for LLMTranslationProvider {
    async fn translate(&self, request: &TranslationRequest) -> Result<TranslationResult> {
        let batches = translation_batches(
            &request.text,
            self.settings.max_paragraphs_per_batch as usize,
        );
        let mut tasks = JoinSet::new();
        let mut translated = vec![String::new(); batches.len()];
        let mut next_batch = 0;
        let max_queued = self.settings.concurrency.max(1) as usize;
        while next_batch < batches.len() || !tasks.is_empty() {
            while next_batch < batches.len() && tasks.len() < max_queued {
                let index = next_batch;
                let mut chunk_request = request.clone();
                chunk_request.text = batches[index].clone();
                let llm_request = LLMRequest {
                    system_prompt: Some(self.system_prompt(&chunk_request)),
                    user_prompt: chunk_request.text,
                    options: LLMOptions {
                        reasoning: self.reasoning_level,
                        temperature: Some(self.settings.temperature),
                        max_tokens: Some(8192),
                    },
                };
                let client = self.llm_client.clone();
                let gate = self.concurrency_gate.clone();
                let request_started_at = self.request_started_at.clone();
                let interval =
                    Duration::from_secs_f64(1.0 / f64::from(self.settings.max_requests_per_second));
                tasks.spawn(async move {
                    let _permit = gate
                        .acquire_owned()
                        .await
                        .map_err(|error| anyhow::anyhow!(error.to_string()))?;
                    {
                        let mut last_started = request_started_at.lock().await;
                        if let Some(last_started) = *last_started {
                            let next_allowed = last_started + interval;
                            tokio::time::sleep_until(next_allowed).await;
                        }
                        *last_started = Some(tokio::time::Instant::now());
                    }
                    let response = client.generate(&llm_request).await?;
                    Ok::<_, anyhow::Error>((index, response.text))
                });
                next_batch += 1;
            }

            if let Some(result) = tasks.join_next().await {
                let (index, text) = result
                    .map_err(|error| {
                        crate::AppError::Other(format!("Translation task failed: {error}"))
                    })?
                    .map_err(|error| crate::AppError::Other(error.to_string()))?;
                translated[index] = text;
            }
        }
        Ok(TranslationResult::success(
            self.id(),
            translated.join("\n\n"),
            None,
            None,
        ))
    }
}

fn translation_batches(text: &str, max_paragraphs: usize) -> Vec<String> {
    if text.is_empty() {
        return vec![text.to_string()];
    }
    let paragraphs = text.split("\n\n").collect::<Vec<_>>();
    paragraphs
        .chunks(max_paragraphs.max(1))
        .map(|chunk| chunk.join("\n\n"))
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::application::providers::TranslationPromptStrategyConfig;
    use crate::application::providers::{LLMClient, LLMRequest, LLMResponse};
    use crate::infrastructure::storage::SqliteConfigStore;
    use async_trait::async_trait;

    struct MockLLMClient {
        response: String,
        requests: Arc<std::sync::Mutex<Vec<LLMRequest>>>,
    }

    #[async_trait]
    impl LLMClient for MockLLMClient {
        async fn generate(&self, request: &LLMRequest) -> anyhow::Result<LLMResponse> {
            self.requests.lock().unwrap().push(request.clone());
            Ok(LLMResponse {
                text: self.response.clone(),
            })
        }
    }

    #[test]
    fn batches_paragraphs_without_losing_boundaries() {
        assert_eq!(
            translation_batches("one\n\ntwo\n\nthree", 2),
            vec!["one\n\ntwo", "three"]
        );
        assert_eq!(
            translation_batches("single paragraph", 10),
            vec!["single paragraph"]
        );
    }

    #[tokio::test]
    async fn rich_text_translation_batches_paragraphs_and_keeps_result_order() {
        struct EchoLLMClient {
            requests: Arc<std::sync::Mutex<Vec<LLMRequest>>>,
        }

        #[async_trait]
        impl LLMClient for EchoLLMClient {
            async fn generate(&self, request: &LLMRequest) -> anyhow::Result<LLMResponse> {
                self.requests.lock().unwrap().push(request.clone());
                Ok(LLMResponse {
                    text: format!("translated:{}", request.user_prompt),
                })
            }
        }

        let requests = Arc::new(std::sync::Mutex::new(Vec::new()));
        let provider = LLMTranslationProvider::new(
            Arc::new(EchoLLMClient {
                requests: requests.clone(),
            }),
            "test-llm-rich-text".to_string(),
            "Test LLM Rich Text".to_string(),
            None,
            ProviderPromptStrategy::default(),
            Arc::new(SqliteConfigStore::new_temp()),
        )
        .with_execution_settings(LLMTranslationSettings {
            rich_text_translation: true,
            max_requests_per_second: 60,
            concurrency: 2,
            max_paragraphs_per_batch: 1,
            temperature: 0.2,
        });

        let result = provider
            .translate(&TranslationRequest {
                text: "<p>one</p>\n\n<p>two</p>\n\n<p>three</p>".to_string(),
                source_lang: "en".to_string(),
                target_lang: "fr".to_string(),
            })
            .await
            .unwrap();

        assert_eq!(
            result.translated_text,
            "translated:<p>one</p>\n\ntranslated:<p>two</p>\n\ntranslated:<p>three</p>"
        );
        let requests = requests.lock().unwrap();
        assert_eq!(requests.len(), 3);
        assert!(requests.iter().all(|request| request
            .system_prompt
            .as_deref()
            .unwrap()
            .contains("preserve all tags")));
    }

    #[tokio::test]
    async fn test_llm_translation_provider() {
        let requests = Arc::new(std::sync::Mutex::new(Vec::new()));
        let mock_client = Arc::new(MockLLMClient {
            response: "Bonjour".to_string(),
            requests,
        });

        let provider = LLMTranslationProvider::new(
            mock_client,
            "test-llm".to_string(),
            "Test LLM".to_string(),
            None,
            ProviderPromptStrategy::default(),
            Arc::new(SqliteConfigStore::new_temp()),
        );

        let request = TranslationRequest {
            text: "Hello".to_string(),
            source_lang: "en".to_string(),
            target_lang: "fr".to_string(),
        };

        let result = provider.translate(&request).await.unwrap();
        assert_eq!(result.translated_text, "Bonjour");
    }

    #[tokio::test]
    async fn test_llm_translation_with_reasoning() {
        let requests = Arc::new(std::sync::Mutex::new(Vec::new()));
        let mock_client = Arc::new(MockLLMClient {
            response: "Bonjour le monde".to_string(),
            requests,
        });

        let provider = LLMTranslationProvider::new(
            mock_client,
            "test-llm-reasoning".to_string(),
            "Test LLM Reasoning".to_string(),
            Some(ReasoningLevel::High),
            ProviderPromptStrategy::default(),
            Arc::new(SqliteConfigStore::new_temp()),
        );

        let request = TranslationRequest {
            text: "Hello world".to_string(),
            source_lang: "auto".to_string(),
            target_lang: "fr".to_string(),
        };

        let result = provider.translate(&request).await.unwrap();
        assert_eq!(result.translated_text, "Bonjour le monde");
    }

    #[tokio::test]
    async fn llm_translation_uses_edited_general_prompt_from_config() {
        let config_file = Arc::new(SqliteConfigStore::new_temp());
        config_file
            .save(
                "translation_prompt_strategies",
                &TranslationPromptStrategyConfig {
                    strategies: vec![crate::application::providers::TranslationPromptStrategy {
                        id: crate::application::providers::DEFAULT_PROMPT_STRATEGY_ID.to_string(),
                        name: "通用翻译".to_string(),
                        description: "".to_string(),
                        system_prompt: "Custom prompt to {target_lang}".to_string(),
                        is_builtin: true,
                        is_deletable: false,
                    }],
                },
            )
            .unwrap();
        let requests = Arc::new(std::sync::Mutex::new(Vec::new()));
        let mock_client = Arc::new(MockLLMClient {
            response: "Bonjour".to_string(),
            requests: requests.clone(),
        });

        let provider = LLMTranslationProvider::new(
            mock_client,
            "test-llm".to_string(),
            "Test LLM".to_string(),
            None,
            ProviderPromptStrategy {
                strategy_id: crate::application::providers::DEFAULT_PROMPT_STRATEGY_ID.to_string(),
                fallback_strategy_id: crate::application::providers::DEFAULT_PROMPT_STRATEGY_ID
                    .to_string(),
            },
            config_file,
        );

        provider
            .translate(&TranslationRequest {
                text: "Hello".to_string(),
                source_lang: "en".to_string(),
                target_lang: "fr".to_string(),
            })
            .await
            .unwrap();

        assert_eq!(
            requests.lock().unwrap()[0].system_prompt.as_deref(),
            Some("Custom prompt to fr")
        );
    }
}
