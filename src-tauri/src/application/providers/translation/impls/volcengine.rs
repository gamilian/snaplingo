use crate::application::providers::common::{CredentialField, Provider};
use crate::application::providers::translation::TranslationProvider;
use crate::application::providers::HttpClient;
use crate::domain::translation::{TranslationRequest, TranslationResult};
use crate::{AppError, Result};
use async_trait::async_trait;
use serde_json::{json, Value};
use std::collections::HashMap;
use std::sync::Arc;

use super::signing::{hex, hmac_sha256, sha256_hex};

#[derive(Clone)]
pub struct VolcengineTranslateProvider {
    http_client: Arc<dyn HttpClient>,
    access_key_id: Option<String>,
    secret_access_key: Option<String>,
    region: String,
}

impl VolcengineTranslateProvider {
    pub fn new(http_client: Arc<dyn HttpClient>) -> Self {
        Self {
            http_client,
            access_key_id: None,
            secret_access_key: None,
            region: "cn-north-1".to_string(),
        }
    }
}

impl Provider for VolcengineTranslateProvider {
    fn id(&self) -> &str {
        "volcengine-translate"
    }
    fn name(&self) -> &str {
        "火山引擎机器翻译"
    }
    fn is_configured(&self) -> bool {
        self.access_key_id.is_some() && self.secret_access_key.is_some()
    }
    fn requires_api_key(&self) -> bool {
        true
    }
    fn credential_fields(&self) -> Vec<CredentialField> {
        vec![
            CredentialField::new("access_key_id", "Access Key ID", false),
            CredentialField::new("secret_access_key", "Secret Access Key", true),
            CredentialField::new("region", "Region", false),
        ]
    }
    fn reconfigure_credentials(&mut self, credentials: &HashMap<String, String>) -> Result<()> {
        self.access_key_id = Some(required(credentials, "access_key_id")?);
        self.secret_access_key = Some(required(credentials, "secret_access_key")?);
        self.region = credentials
            .get("region")
            .map(String::as_str)
            .filter(|region| !region.trim().is_empty())
            .unwrap_or("cn-north-1")
            .trim()
            .to_string();
        Ok(())
    }
}

#[async_trait]
impl TranslationProvider for VolcengineTranslateProvider {
    fn with_credentials(
        &self,
        credentials: &HashMap<String, String>,
    ) -> Result<Arc<dyn TranslationProvider>> {
        let mut replacement = self.clone();
        replacement.reconfigure_credentials(credentials)?;
        Ok(Arc::new(replacement))
    }

    async fn translate(&self, request: &TranslationRequest) -> Result<TranslationResult> {
        let access_key = self
            .access_key_id
            .as_deref()
            .ok_or_else(|| AppError::Other("Volcengine Access Key ID not configured".into()))?;
        let secret_key = self
            .secret_access_key
            .as_deref()
            .ok_or_else(|| AppError::Other("Volcengine Secret Access Key not configured".into()))?;
        let host = "translate.volcengineapi.com";
        let query = "Action=TranslateText&Version=2020-06-01";
        let url = format!("https://{host}/?{query}");
        let mut payload = json!({ "TargetLanguage": volc_language(&request.target_lang), "TextList": [request.text] });
        if !request.source_lang.is_empty() && !request.source_lang.eq_ignore_ascii_case("auto") {
            payload["SourceLanguage"] = json!(volc_language(&request.source_lang));
        }
        let body = payload.to_string();
        let now = chrono::Utc::now();
        let date = now.format("%Y%m%d").to_string();
        let x_date = now.format("%Y%m%dT%H%M%SZ").to_string();
        let content_type = "application/json";
        let canonical_headers =
            format!("content-type:{content_type}\nhost:{host}\nx-date:{x_date}\n");
        let signed_headers = "content-type;host;x-date";
        let canonical_request = format!("POST\n/\nAction=TranslateText&Version=2020-06-01\n{canonical_headers}\n{signed_headers}\n{}", sha256_hex(body.as_bytes()));
        let scope = format!("{date}/{}/translate/request", self.region);
        let string_to_sign = format!(
            "HMAC-SHA256\n{x_date}\n{scope}\n{}",
            sha256_hex(canonical_request.as_bytes())
        );
        let k_date = hmac_sha256(secret_key.as_bytes(), date.as_bytes());
        let k_region = hmac_sha256(&k_date, self.region.as_bytes());
        let k_service = hmac_sha256(&k_region, b"translate");
        let k_signing = hmac_sha256(&k_service, b"request");
        let signature = hex(&hmac_sha256(&k_signing, string_to_sign.as_bytes()));
        let authorization = format!("HMAC-SHA256 Credential={access_key}/{scope}, SignedHeaders={signed_headers}, Signature={signature}");
        let headers = HashMap::from([
            ("Content-Type".to_string(), content_type.to_string()),
            ("Host".to_string(), host.to_string()),
            ("X-Date".to_string(), x_date),
            ("Authorization".to_string(), authorization),
        ]);
        let response = self
            .http_client
            .post(&url, headers, body)
            .await
            .map_err(|error| AppError::Other(format!("HTTP request failed: {error}")))?;
        if response.status != 200 {
            return Err(AppError::Other(format!(
                "Volcengine Translate returned status {}",
                response.status
            )));
        }
        let json: Value = serde_json::from_str(&response.body)?;
        if let Some(error) = json
            .get("ResponseMetadata")
            .and_then(|metadata| metadata.get("Error"))
        {
            if !error.is_null() {
                return Err(AppError::Other(format!(
                    "Volcengine Translate error {}: {}",
                    error
                        .get("Code")
                        .and_then(Value::as_str)
                        .unwrap_or("unknown"),
                    error
                        .get("Message")
                        .and_then(Value::as_str)
                        .unwrap_or("Unknown error")
                )));
            }
        }
        let translation = json
            .get("TranslationList")
            .and_then(Value::as_array)
            .and_then(|list| list.first())
            .ok_or_else(|| AppError::Other("No translation result from Volcengine".into()))?;
        let text = translation
            .get("Translation")
            .and_then(Value::as_str)
            .filter(|text| !text.is_empty())
            .ok_or_else(|| AppError::Other("Empty translation result from Volcengine".into()))?;
        let detected = translation
            .get("DetectedSourceLanguage")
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

fn required(credentials: &HashMap<String, String>, field: &str) -> Result<String> {
    credentials
        .get(field)
        .map(|value| value.trim())
        .filter(|value| !value.is_empty())
        .map(str::to_string)
        .ok_or_else(|| AppError::Other(format!("Missing {field}")))
}

fn volc_language(language: &str) -> &str {
    match language.to_ascii_lowercase().as_str() {
        "zh-cn" | "zh-hans" => "zh",
        "zh-tw" | "zh-hant" => "zh-Hant",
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
        requests: Mutex<Vec<(String, HashMap<String, String>, String)>>,
    }
    #[async_trait]
    impl HttpClient for MockHttpClient {
        async fn post(
            &self,
            url: &str,
            headers: HashMap<String, String>,
            body: String,
        ) -> anyhow::Result<HttpResponse> {
            self.requests
                .lock()
                .unwrap()
                .push((url.into(), headers, body));
            Ok(self.response.clone())
        }
        async fn get(&self, _: &str, _: HashMap<String, String>) -> anyhow::Result<HttpResponse> {
            unreachable!()
        }
    }

    #[tokio::test]
    async fn signs_requests_and_parses_translation() {
        let client = Arc::new(MockHttpClient { response: HttpResponse { status: 200, body: r#"{"TranslationList":[{"Translation":"你好","DetectedSourceLanguage":"en"}],"ResponseMetadata":{"Error":null}}"#.into(), headers: HashMap::new() }, requests: Mutex::new(Vec::new()) });
        let provider = VolcengineTranslateProvider::new(client.clone())
            .with_credentials(&HashMap::from([
                ("access_key_id".into(), "ak".into()),
                ("secret_access_key".into(), "sk".into()),
            ]))
            .unwrap();
        let result = provider
            .translate(&TranslationRequest {
                text: "hello".into(),
                source_lang: "auto".into(),
                target_lang: "zh-CN".into(),
            })
            .await
            .unwrap();
        assert_eq!(result.translated_text, "你好");
        let requests = client.requests.lock().unwrap();
        assert!(requests[0].1.contains_key("Authorization"));
        let body: Value = serde_json::from_str(&requests[0].2).unwrap();
        assert!(body.get("SourceLanguage").is_none());
        assert_eq!(body["TargetLanguage"], "zh");
    }
}
