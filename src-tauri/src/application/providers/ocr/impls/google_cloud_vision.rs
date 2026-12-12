use crate::application::providers::common::{CredentialField, Provider};
use crate::application::providers::ocr::OcrProvider;
use crate::application::providers::HttpClient;
use crate::domain::ocr::{OcrRequest, OcrResult};
use crate::{AppError, Result};
use async_trait::async_trait;
use base64::engine::general_purpose::STANDARD;
use base64::Engine;
use serde_json::{json, Value};
use std::collections::HashMap;
use std::sync::Arc;

#[derive(Clone)]
pub struct GoogleCloudVisionOcrProvider {
    http_client: Arc<dyn HttpClient>,
    api_key: Option<String>,
}

impl GoogleCloudVisionOcrProvider {
    pub fn new(http_client: Arc<dyn HttpClient>) -> Self {
        Self {
            http_client,
            api_key: None,
        }
    }
}

impl Provider for GoogleCloudVisionOcrProvider {
    fn id(&self) -> &str {
        "google-cloud-vision-ocr"
    }

    fn name(&self) -> &str {
        "Google Cloud Vision OCR"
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
        let api_key = credentials
            .get("api_key")
            .map(|key| key.trim())
            .filter(|key| !key.is_empty())
            .ok_or_else(|| AppError::Other("Missing API Key".to_string()))?;
        self.api_key = Some(api_key.to_string());
        Ok(())
    }
}

#[async_trait]
impl OcrProvider for GoogleCloudVisionOcrProvider {
    fn with_credentials(
        &self,
        credentials: &HashMap<String, String>,
    ) -> Result<Arc<dyn OcrProvider>> {
        let mut replacement = self.clone();
        replacement.reconfigure_credentials(credentials)?;
        Ok(Arc::new(replacement))
    }

    async fn recognize(&self, request: &OcrRequest) -> Result<OcrResult> {
        let api_key = self.api_key.as_deref().ok_or_else(|| {
            AppError::Other("Google Cloud Vision API Key not configured".to_string())
        })?;
        let url = format!(
            "https://vision.googleapis.com/v1/images:annotate?key={}",
            urlencoding::encode(api_key)
        );
        let body = json!({
            "requests": [{
                "image": { "content": STANDARD.encode(&request.image_data) },
                "features": [{ "type": "TEXT_DETECTION" }]
            }]
        })
        .to_string();
        let headers = HashMap::from([("Content-Type".to_string(), "application/json".to_string())]);
        let response = self
            .http_client
            .post(&url, headers, body)
            .await
            .map_err(|error| AppError::Other(format!("HTTP request failed: {error}")))?;
        if response.status != 200 {
            return Err(AppError::Other(format!(
                "Google Cloud Vision API returned status {}: {}",
                response.status, response.body
            )));
        }

        let value: Value = serde_json::from_str(&response.body)?;
        let result = value
            .get("responses")
            .and_then(Value::as_array)
            .and_then(|responses| responses.first())
            .ok_or_else(|| AppError::Other("No OCR result from Google Cloud Vision".to_string()))?;
        if let Some(error) = result.get("error") {
            let message = error
                .get("message")
                .and_then(Value::as_str)
                .unwrap_or("Unknown error");
            return Err(AppError::Other(format!(
                "Google Cloud Vision API error: {message}"
            )));
        }
        let text = result
            .get("fullTextAnnotation")
            .and_then(|annotation| annotation.get("text"))
            .and_then(Value::as_str)
            .or_else(|| {
                result
                    .get("textAnnotations")
                    .and_then(Value::as_array)
                    .and_then(|annotations| annotations.first())
                    .and_then(|annotation| annotation.get("description"))
                    .and_then(Value::as_str)
            })
            .unwrap_or_default();
        if text.is_empty() {
            return Err(AppError::Other(
                "Google Cloud Vision returned no text".to_string(),
            ));
        }

        Ok(OcrResult::from_text(text, None))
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
    async fn recognizes_text_from_cloud_vision_response() {
        let provider = GoogleCloudVisionOcrProvider::new(Arc::new(MockHttpClient(HttpResponse {
            status: 200,
            body: r#"{"responses":[{"fullTextAnnotation":{"text":"Hello\nworld"}}]}"#.to_string(),
            headers: HashMap::new(),
        })));
        let provider = provider
            .with_credentials(&HashMap::from([("api_key".to_string(), "key".to_string())]))
            .unwrap();
        let result = provider
            .recognize(&OcrRequest {
                image_data: vec![1, 2, 3],
                language: None,
            })
            .await
            .unwrap();

        assert_eq!(result.text, "Hello\nworld");
    }

    #[test]
    fn validates_api_key_configuration() {
        let mut provider =
            GoogleCloudVisionOcrProvider::new(Arc::new(MockHttpClient(HttpResponse {
                status: 200,
                body: String::new(),
                headers: HashMap::new(),
            })));
        assert!(provider.reconfigure_credentials(&HashMap::new()).is_err());
        assert!(provider
            .reconfigure_credentials(&HashMap::from([("api_key".to_string(), "key".to_string())]))
            .is_ok());
    }
}
