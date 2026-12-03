use crate::application::providers::common::Provider;
use crate::application::providers::translation::TranslationProvider;
use crate::application::providers::HttpClient;
use crate::domain::translation::{TranslationRequest, TranslationResult};
use crate::{AppError, Result};
use async_trait::async_trait;
use serde::Deserialize;
use std::collections::HashMap;
use std::sync::Arc;

pub struct YoudaoTranslateProvider {
    http_client: Arc<dyn HttpClient>,
}

impl YoudaoTranslateProvider {
    pub fn new(http_client: Arc<dyn HttpClient>) -> Self {
        Self { http_client }
    }
}

impl Provider for YoudaoTranslateProvider {
    fn id(&self) -> &str {
        "youdao-translate"
    }

    fn name(&self) -> &str {
        "有道翻译"
    }

    fn is_configured(&self) -> bool {
        true
    }

    fn requires_api_key(&self) -> bool {
        false
    }
}

#[derive(Deserialize)]
struct YoudaoResponse {
    translation: Option<Vec<String>>,
    #[serde(alias = "errorCode")]
    error_code: Option<String>,
    #[serde(alias = "errorMessage")]
    error_msg: Option<String>,
    code: Option<serde_json::Value>,
    msg: Option<String>,
}

#[async_trait]
impl TranslationProvider for YoudaoTranslateProvider {
    async fn translate(&self, request: &TranslationRequest) -> Result<TranslationResult> {
        let mut headers = HashMap::new();
        headers.insert(
            "Content-Type".to_string(),
            "application/x-www-form-urlencoded".to_string(),
        );
        let body = format!(
            "q={}&from={}&to={}",
            urlencoding::encode(&request.text),
            urlencoding::encode(&youdao_language(&request.source_lang)),
            urlencoding::encode(&youdao_language(&request.target_lang)),
        );
        let response = self
            .http_client
            .post("https://aidemo.youdao.com/trans", headers, body)
            .await
            .map_err(|error| AppError::Other(format!("HTTP request failed: {error}")))?;

        if response.status != 200 {
            return Err(AppError::Other(format!(
                "Youdao Translate API returned status {}: {}",
                response.status, response.body
            )));
        }

        let result: YoudaoResponse = serde_json::from_str(&response.body)?;
        let response_code = result
            .code
            .filter(|code| code.as_i64() != Some(0) && code.as_str() != Some("0"));
        let error_code = result.error_code.filter(|code| code != "0").or_else(|| {
            response_code.map(|code| {
                code.as_str()
                    .map(str::to_string)
                    .unwrap_or_else(|| code.to_string())
            })
        });
        if let Some(code) = error_code {
            let message = result
                .error_msg
                .or(result.msg)
                .unwrap_or_else(|| "Unknown error".to_string());
            if code == "401" {
                return Err(AppError::Unauthorized(format!(
                    "Youdao Translate API requires login: {message} (code {code})"
                )));
            }
            return Err(AppError::Other(format!(
                "Youdao Translate API error {code}: {message}"
            )));
        }
        let translated_text = result
            .translation
            .and_then(|translations| translations.into_iter().next())
            .filter(|text| !text.is_empty())
            .ok_or_else(|| AppError::Other("Empty translation result from Youdao".to_string()))?;

        Ok(TranslationResult::success(
            self.id(),
            translated_text,
            None,
            None,
        ))
    }
}

fn youdao_language(language: &str) -> &str {
    match language.to_ascii_lowercase().as_str() {
        "" | "auto" => "Auto",
        "zh" | "zh-cn" | "zh-hans" => "zh-CHS",
        "zh-tw" | "zh-hant" => "zh-CHT",
        "en" => "en",
        "ja" => "ja",
        "ko" => "ko",
        "fr" => "fr",
        "ru" => "ru",
        _ => language,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::application::providers::HttpResponse;

    struct MockHttpClient(HttpResponse);

    #[async_trait]
    impl HttpClient for MockHttpClient {
        async fn post(
            &self,
            _url: &str,
            _headers: HashMap<String, String>,
            _body: String,
        ) -> anyhow::Result<HttpResponse> {
            Ok(self.0.clone())
        }

        async fn get(
            &self,
            _url: &str,
            _headers: HashMap<String, String>,
        ) -> anyhow::Result<HttpResponse> {
            unreachable!()
        }
    }

    #[tokio::test]
    async fn translates_using_the_public_demo_api() {
        let provider = YoudaoTranslateProvider::new(Arc::new(MockHttpClient(HttpResponse {
            status: 200,
            body: r#"{"code":0,"errorCode":"0","translation":["你好"]}"#.to_string(),
            headers: HashMap::new(),
        })));
        let result = provider
            .translate(&TranslationRequest {
                text: "hello world".to_string(),
                source_lang: "en".to_string(),
                target_lang: "zh-CN".to_string(),
            })
            .await
            .unwrap();

        assert_eq!(provider.id(), "youdao-translate");
        assert_eq!(result.translated_text, "你好");
    }

    #[tokio::test]
    async fn reports_login_required_response_instead_of_empty_translation() {
        let provider = YoudaoTranslateProvider::new(Arc::new(MockHttpClient(HttpResponse {
            status: 200,
            body: r#"{"code":401,"msg":"not login"}"#.to_string(),
            headers: HashMap::new(),
        })));

        let error = provider
            .translate(&TranslationRequest {
                text: "hello world".to_string(),
                source_lang: "en".to_string(),
                target_lang: "zh-CN".to_string(),
            })
            .await
            .unwrap_err()
            .to_string();

        assert!(error.contains("Unauthorized"), "{error}");
        assert!(error.contains("requires login"), "{error}");
        assert!(error.contains("not login"), "{error}");
        assert!(!error.contains("Empty translation result"), "{error}");
    }

    #[test]
    fn maps_chinese_and_auto_language_codes() {
        assert_eq!(youdao_language("auto"), "Auto");
        assert_eq!(youdao_language("zh-CN"), "zh-CHS");
        assert_eq!(youdao_language("zh-TW"), "zh-CHT");
    }
}
