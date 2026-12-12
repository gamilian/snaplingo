use crate::application::providers::common::{CredentialField, Provider};
use crate::application::providers::translation::TranslationProvider;
use crate::application::providers::HttpClient;
use crate::domain::translation::{TranslationRequest, TranslationResult};
use crate::{AppError, Result};
use async_trait::async_trait;
use serde_json::Value;
use std::collections::HashMap;
use std::sync::Arc;

#[derive(Clone)]
pub struct NiuTransProvider {
    http_client: Arc<dyn HttpClient>,
    api_key: Option<String>,
}

impl NiuTransProvider {
    pub fn new(http_client: Arc<dyn HttpClient>) -> Self {
        Self {
            http_client,
            api_key: None,
        }
    }
}

impl Provider for NiuTransProvider {
    fn id(&self) -> &str {
        "niutrans"
    }
    fn name(&self) -> &str {
        "小牛翻译"
    }
    fn is_configured(&self) -> bool {
        self.api_key.is_some()
    }
    fn requires_api_key(&self) -> bool {
        true
    }
    fn credential_fields(&self) -> Vec<CredentialField> {
        vec![CredentialField::new("api_key", "API Key", true)]
    }
    fn reconfigure_credentials(&mut self, credentials: &HashMap<String, String>) -> Result<()> {
        self.api_key = Some(
            credentials
                .get("api_key")
                .map(|key| key.trim())
                .filter(|key| !key.is_empty())
                .ok_or_else(|| AppError::Other("Missing NiuTrans API Key".into()))?
                .to_string(),
        );
        Ok(())
    }
}

#[async_trait]
impl TranslationProvider for NiuTransProvider {
    fn with_credentials(
        &self,
        credentials: &HashMap<String, String>,
    ) -> Result<Arc<dyn TranslationProvider>> {
        let mut replacement = self.clone();
        replacement.reconfigure_credentials(credentials)?;
        Ok(Arc::new(replacement))
    }

    async fn translate(&self, request: &TranslationRequest) -> Result<TranslationResult> {
        let api_key = self
            .api_key
            .as_deref()
            .ok_or_else(|| AppError::Other("NiuTrans API Key not configured".into()))?;
        let body = [
            ("from", niutrans_language(&request.source_lang)),
            ("to", niutrans_language(&request.target_lang)),
            ("apikey", api_key),
            ("src_text", request.text.as_str()),
        ]
        .iter()
        .map(|(key, value)| {
            format!(
                "{}={}",
                urlencoding::encode(key),
                urlencoding::encode(value)
            )
        })
        .collect::<Vec<_>>()
        .join("&");
        let headers = HashMap::from([(
            "Content-Type".to_string(),
            "application/x-www-form-urlencoded".to_string(),
        )]);
        let response = self
            .http_client
            .post(
                "https://api.niutrans.com/NiuTransServer/translation",
                headers,
                body,
            )
            .await
            .map_err(|error| AppError::Other(format!("HTTP request failed: {error}")))?;
        if response.status != 200 {
            return Err(AppError::Other(format!(
                "NiuTrans API returned status {}",
                response.status
            )));
        }
        let json: Value = serde_json::from_str(&response.body)?;
        if let Some(error) = json.get("error_code").or_else(|| json.get("errorCode")) {
            let message = json
                .get("error_msg")
                .or_else(|| json.get("errorMsg"))
                .and_then(Value::as_str)
                .unwrap_or("Translation request failed");
            return Err(AppError::Other(format!(
                "NiuTrans error {error}: {message}"
            )));
        }
        let translated = json
            .get("tgt_text")
            .or_else(|| json.get("tgt"))
            .or_else(|| json.get("translation"))
            .or_else(|| json.get("translatedText"))
            .and_then(Value::as_str)
            .filter(|text| !text.is_empty())
            .ok_or_else(|| AppError::Other("Empty translation result from NiuTrans".into()))?;
        Ok(TranslationResult::success(
            self.id(),
            translated.to_string(),
            None,
            None,
        ))
    }
}

fn niutrans_language(language: &str) -> &str {
    match language.to_ascii_lowercase().as_str() {
        "" | "auto" => "auto",
        "zh-cn" | "zh-hans" => "zh",
        "zh-tw" | "zh-hant" => "cht",
        _ => language,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::application::providers::HttpResponse;
    use std::sync::Mutex;

    struct MockHttpClient {
        response: HttpResponse,
        body: Mutex<String>,
    }
    #[async_trait]
    impl HttpClient for MockHttpClient {
        async fn post(
            &self,
            _: &str,
            _: HashMap<String, String>,
            body: String,
        ) -> anyhow::Result<HttpResponse> {
            *self.body.lock().unwrap() = body;
            Ok(self.response.clone())
        }
        async fn get(&self, _: &str, _: HashMap<String, String>) -> anyhow::Result<HttpResponse> {
            unreachable!()
        }
    }

    #[tokio::test]
    async fn submits_text_and_parses_niutrans_result() {
        let client = Arc::new(MockHttpClient {
            response: HttpResponse {
                status: 200,
                body: r#"{"tgt_text":"你好"}"#.into(),
                headers: HashMap::new(),
            },
            body: Mutex::new(String::new()),
        });
        let provider = NiuTransProvider::new(client.clone())
            .with_credentials(&HashMap::from([("api_key".into(), "secret".into())]))
            .unwrap();
        let result = provider
            .translate(&TranslationRequest {
                text: "hello world".into(),
                source_lang: "en".into(),
                target_lang: "zh-CN".into(),
            })
            .await
            .unwrap();
        assert_eq!(result.translated_text, "你好");
        assert!(client.body.lock().unwrap().contains("apikey=secret"));
        assert!(client
            .body
            .lock()
            .unwrap()
            .contains("src_text=hello%20world"));
        assert!(!client.body.lock().unwrap().contains("free="));
    }
}
