use crate::application::providers::common::{CredentialField, Provider};
use crate::application::providers::ocr::OcrProvider;
use crate::application::providers::HttpClient;
use crate::domain::ocr::{OcrRequest, OcrResult};
use crate::{AppError, Result};
use async_trait::async_trait;
use serde_json::Value;
use std::collections::HashMap;
use std::sync::Arc;

#[derive(Clone)]
pub struct AzureVisionOcrProvider {
    http_client: Arc<dyn HttpClient>,
    endpoint: Option<String>,
    api_key: Option<String>,
}

impl AzureVisionOcrProvider {
    pub fn new(http_client: Arc<dyn HttpClient>) -> Self {
        Self {
            http_client,
            endpoint: None,
            api_key: None,
        }
    }
}

impl Provider for AzureVisionOcrProvider {
    fn id(&self) -> &str {
        "azure-vision-ocr"
    }

    fn name(&self) -> &str {
        "Azure AI Vision OCR"
    }

    fn is_configured(&self) -> bool {
        self.endpoint.is_some() && self.api_key.is_some()
    }

    fn requires_api_key(&self) -> bool {
        true
    }

    fn credential_fields(&self) -> Vec<CredentialField> {
        vec![
            CredentialField::new("endpoint", "Azure endpoint", false),
            CredentialField::new("api_key", "Subscription Key", true),
        ]
    }

    fn reconfigure_credentials(&mut self, credentials: &HashMap<String, String>) -> Result<()> {
        let endpoint = credentials
            .get("endpoint")
            .map(|endpoint| endpoint.trim().trim_end_matches('/'))
            .filter(|endpoint| !endpoint.is_empty())
            .ok_or_else(|| AppError::Other("Missing Azure endpoint".to_string()))?;
        let api_key = credentials
            .get("api_key")
            .map(|key| key.trim())
            .filter(|key| !key.is_empty())
            .ok_or_else(|| AppError::Other("Missing Azure subscription key".to_string()))?;
        self.endpoint = Some(endpoint.to_string());
        self.api_key = Some(api_key.to_string());
        Ok(())
    }
}

#[async_trait]
impl OcrProvider for AzureVisionOcrProvider {
    fn with_credentials(
        &self,
        credentials: &HashMap<String, String>,
    ) -> Result<Arc<dyn OcrProvider>> {
        let mut replacement = self.clone();
        replacement.reconfigure_credentials(credentials)?;
        Ok(Arc::new(replacement))
    }

    async fn recognize(&self, request: &OcrRequest) -> Result<OcrResult> {
        let endpoint = self
            .endpoint
            .as_deref()
            .ok_or_else(|| AppError::Other("Azure endpoint not configured".to_string()))?;
        let api_key = self
            .api_key
            .as_deref()
            .ok_or_else(|| AppError::Other("Azure subscription key not configured".to_string()))?;
        let url = format!(
            "{endpoint}/computervision/imageanalysis:analyze?api-version=2024-02-01&features=read"
        );
        let headers = HashMap::from([
            (
                "Content-Type".to_string(),
                "application/octet-stream".to_string(),
            ),
            ("Ocp-Apim-Subscription-Key".to_string(), api_key.to_string()),
        ]);
        let response = self
            .http_client
            .post_bytes(&url, headers, request.image_data.clone())
            .await
            .map_err(|error| AppError::Other(format!("HTTP request failed: {error}")))?;
        if response.status != 200 {
            return Err(AppError::Other(format!(
                "Azure AI Vision API returned status {}: {}",
                response.status, response.body
            )));
        }

        let value: Value = serde_json::from_str(&response.body)?;
        let read_result = value.get("readResult").unwrap_or(&value);
        let text = read_result
            .get("content")
            .and_then(Value::as_str)
            .filter(|text| !text.is_empty())
            .map(str::to_string)
            .or_else(|| azure_lines(read_result));
        let text = text
            .filter(|text| !text.is_empty())
            .ok_or_else(|| AppError::Other("Azure AI Vision returned no text".to_string()))?;

        Ok(OcrResult::from_text(text, None))
    }
}

fn azure_lines(read_result: &Value) -> Option<String> {
    let blocks = read_result.get("blocks")?.as_array()?;
    let lines = blocks
        .iter()
        .flat_map(|block| {
            block
                .get("lines")
                .and_then(Value::as_array)
                .into_iter()
                .flatten()
        })
        .filter_map(|line| line.get("text").and_then(Value::as_str))
        .collect::<Vec<_>>();
    (!lines.is_empty()).then(|| lines.join("\n"))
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

        async fn post_bytes(
            &self,
            _url: &str,
            _headers: HashMap<String, String>,
            _body: Vec<u8>,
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
    async fn recognizes_cloud_vision_read_lines() {
        let provider = AzureVisionOcrProvider::new(Arc::new(MockHttpClient(HttpResponse {
            status: 200,
            body: r#"{"readResult":{"blocks":[{"lines":[{"text":"Hello"},{"text":"world"}]}]}}"#
                .to_string(),
            headers: HashMap::new(),
        })));
        let provider = provider
            .with_credentials(&HashMap::from([
                (
                    "endpoint".to_string(),
                    "https://example.cognitiveservices.azure.com/".to_string(),
                ),
                ("api_key".to_string(), "secret".to_string()),
            ]))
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
    fn requires_endpoint_and_subscription_key() {
        let mut provider = AzureVisionOcrProvider::new(Arc::new(MockHttpClient(HttpResponse {
            status: 200,
            body: String::new(),
            headers: HashMap::new(),
        })));
        assert!(provider.reconfigure_credentials(&HashMap::new()).is_err());
        assert!(provider
            .reconfigure_credentials(&HashMap::from([
                ("endpoint".to_string(), "https://example.test".to_string()),
                ("api_key".to_string(), "key".to_string()),
            ]))
            .is_ok());
    }
}
