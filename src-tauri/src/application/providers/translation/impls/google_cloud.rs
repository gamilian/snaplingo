use crate::application::providers::common::{CredentialField, Provider};
use crate::application::providers::translation::TranslationProvider;
use crate::application::providers::HttpClient;
use crate::domain::translation::{TranslationRequest, TranslationResult};
use crate::{AppError, Result};
use async_trait::async_trait;
use serde_json::{json, Value};
use std::collections::HashMap;
use std::sync::Arc;

#[derive(Clone)]
pub struct GoogleCloudTranslateProvider {
    http_client: Arc<dyn HttpClient>,
    api_key: Option<String>,
}

impl GoogleCloudTranslateProvider {
    pub fn new(http_client: Arc<dyn HttpClient>) -> Self {
        Self {
            http_client,
            api_key: None,
        }
    }
}

impl Provider for GoogleCloudTranslateProvider {
    fn id(&self) -> &str {
        "google-cloud-translate"
    }

    fn name(&self) -> &str {
        "Google Cloud Translation"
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
        let key = credentials
            .get("api_key")
            .map(|key| key.trim())
            .filter(|key| !key.is_empty())
            .ok_or_else(|| AppError::Other("Missing Google Cloud Translation API Key".into()))?;
        self.api_key = Some(key.to_string());
        Ok(())
    }
}

#[async_trait]
impl TranslationProvider for GoogleCloudTranslateProvider {
    fn with_credentials(
        &self,
        credentials: &HashMap<String, String>,
    ) -> Result<Arc<dyn TranslationProvider>> {
        let mut replacement = self.clone();
        replacement.reconfigure_credentials(credentials)?;
        Ok(Arc::new(replacement))
    }

    async fn translate(&self, request: &TranslationRequest) -> Result<TranslationResult> {
        let key = self.api_key.as_deref().ok_or_else(|| {
            AppError::Other("Google Cloud Translation API Key not configured".into())
        })?;
        let url = format!(
            "https://translation.googleapis.com/language/translate/v2?key={}",
            urlencoding::encode(key)
        );
        let mut body = json!({
            "q": request.text,
            "target": google_language(&request.target_lang),
            "format": "text"
        });
        if !request.source_lang.is_empty() && !request.source_lang.eq_ignore_ascii_case("auto") {
            body["source"] = json!(google_language(&request.source_lang));
        }
        let headers = HashMap::from([("Content-Type".to_string(), "application/json".to_string())]);
        let response = self
            .http_client
            .post(&url, headers, body.to_string())
            .await
            .map_err(|error| AppError::Other(format!("HTTP request failed: {error}")))?;
        if response.status != 200 {
            return Err(AppError::Other(format!(
                "Google Cloud Translation API returned status {}",
                response.status
            )));
        }
        let json: Value = serde_json::from_str(&response.body)?;
        if let Some(message) = json
            .get("error")
            .and_then(|error| error.get("message"))
            .and_then(Value::as_str)
        {
            return Err(AppError::Other(format!(
                "Google Cloud Translation API error: {message}"
            )));
        }
        let translation = json
            .get("data")
            .and_then(|data| data.get("translations"))
            .and_then(Value::as_array)
            .and_then(|translations| translations.first())
            .ok_or_else(|| AppError::Other("No translation result from Google Cloud".into()))?;
        let text = translation
            .get("translatedText")
            .and_then(Value::as_str)
            .filter(|text| !text.is_empty())
            .ok_or_else(|| AppError::Other("Empty translation result from Google Cloud".into()))?;
        let detected = translation
            .get("detectedSourceLanguage")
            .and_then(Value::as_str)
            .map(str::to_string);

        Ok(TranslationResult::success(
            self.id(),
            text.to_string(),
            detected,
            None,
        ))
    }
}

fn google_language(language: &str) -> &str {
    match language.to_ascii_lowercase().as_str() {
        "zh" | "zh-cn" | "zh-hans" => "zh-CN",
        "zh-tw" | "zh-hant" => "zh-TW",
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
        requests: Mutex<Vec<(String, String)>>,
    }

    #[async_trait]
    impl HttpClient for MockHttpClient {
        async fn post(
            &self,
            url: &str,
            _headers: HashMap<String, String>,
            body: String,
        ) -> anyhow::Result<HttpResponse> {
            self.requests.lock().unwrap().push((url.into(), body));
            Ok(self.response.clone())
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
    async fn translates_with_a_configured_google_cloud_key() {
        let client = Arc::new(MockHttpClient {
            response: HttpResponse {
                status: 200,
                body: r#"{"data":{"translations":[{"translatedText":"Hello","detectedSourceLanguage":"fr"}]}}"#.into(),
                headers: HashMap::new(),
            },
            requests: Mutex::new(Vec::new()),
        });
        let provider = GoogleCloudTranslateProvider::new(client.clone());
        let provider = provider
            .with_credentials(&HashMap::from([("api_key".into(), "cloud-key".into())]))
            .unwrap();
        let result = provider
            .translate(&TranslationRequest {
                text: "Bonjour".into(),
                source_lang: "auto".into(),
                target_lang: "en".into(),
            })
            .await
            .unwrap();

        assert_eq!(result.translated_text, "Hello");
        assert_eq!(result.detected_language.as_deref(), Some("fr"));
        let requests = client.requests.lock().unwrap();
        assert!(requests[0].0.contains("key=cloud-key"));
        let body: Value = serde_json::from_str(&requests[0].1).unwrap();
        assert!(body.get("source").is_none());
        assert_eq!(body["target"], "en");
    }
}
