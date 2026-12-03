use crate::application::providers::common::{CredentialField, Provider};
use crate::application::providers::translation::TranslationProvider;
use crate::application::providers::HttpClient;
use crate::domain::translation::{TranslationRequest, TranslationResult};
use crate::{AppError, Result};
use async_trait::async_trait;
use serde_json::{json, Value};
use std::collections::HashMap;
use std::sync::Arc;

use super::signing::hmac_sha256;

#[derive(Clone)]
pub struct TencentTranslateProvider {
    http_client: Arc<dyn HttpClient>,
    secret_id: Option<String>,
    secret_key: Option<String>,
    region: String,
}

impl TencentTranslateProvider {
    pub fn new(http_client: Arc<dyn HttpClient>) -> Self {
        Self {
            http_client,
            secret_id: None,
            secret_key: None,
            region: "ap-beijing".to_string(),
        }
    }
}

impl Provider for TencentTranslateProvider {
    fn id(&self) -> &str {
        "tencent-translate"
    }

    fn name(&self) -> &str {
        "腾讯云机器翻译 TMT"
    }

    fn is_configured(&self) -> bool {
        self.secret_id.is_some() && self.secret_key.is_some()
    }

    fn requires_api_key(&self) -> bool {
        true
    }

    fn credential_fields(&self) -> Vec<CredentialField> {
        vec![
            CredentialField::new("secret_id", "SecretId", false),
            CredentialField::new("secret_key", "SecretKey", true),
            CredentialField::new("region", "Region", false),
        ]
    }

    fn reconfigure_credentials(&mut self, credentials: &HashMap<String, String>) -> Result<()> {
        let secret_id = required(credentials, "secret_id", "SecretId")?;
        let secret_key = required(credentials, "secret_key", "SecretKey")?;
        self.secret_id = Some(secret_id);
        self.secret_key = Some(secret_key);
        self.region = credentials
            .get("region")
            .map(String::as_str)
            .filter(|region| !region.trim().is_empty())
            .unwrap_or("ap-beijing")
            .trim()
            .to_string();
        Ok(())
    }
}

#[async_trait]
impl TranslationProvider for TencentTranslateProvider {
    fn with_credentials(
        &self,
        credentials: &HashMap<String, String>,
    ) -> Result<Arc<dyn TranslationProvider>> {
        let mut replacement = self.clone();
        replacement.reconfigure_credentials(credentials)?;
        Ok(Arc::new(replacement))
    }

    async fn translate(&self, request: &TranslationRequest) -> Result<TranslationResult> {
        let secret_id = self
            .secret_id
            .as_deref()
            .ok_or_else(|| AppError::Other("Tencent SecretId not configured".into()))?;
        let secret_key = self
            .secret_key
            .as_deref()
            .ok_or_else(|| AppError::Other("Tencent SecretKey not configured".into()))?;
        let timestamp = chrono::Utc::now().timestamp();
        let date = chrono::DateTime::from_timestamp(timestamp, 0)
            .ok_or_else(|| AppError::Other("Invalid current timestamp".into()))?
            .format("%Y-%m-%d")
            .to_string();
        let host = "tmt.tencentcloudapi.com";
        let payload = json!({
            "Source": tencent_language(&request.source_lang),
            "Target": tencent_language(&request.target_lang),
            "ProjectId": 0,
            "SourceText": request.text
        })
        .to_string();
        let canonical_headers =
            format!("content-type:application/json; charset=utf-8\nhost:{host}\n");
        let signed_headers = "content-type;host";
        let canonical_request = format!(
            "POST\n/\n\n{canonical_headers}\n{signed_headers}\n{}",
            super::signing::sha256_hex(payload.as_bytes())
        );
        let scope = format!("{date}/tmt/tc3_request");
        let string_to_sign = format!(
            "TC3-HMAC-SHA256\n{timestamp}\n{scope}\n{}",
            super::signing::sha256_hex(canonical_request.as_bytes())
        );
        let secret_date = hmac_sha256(format!("TC3{secret_key}").as_bytes(), date.as_bytes());
        let secret_service = hmac_sha256(&secret_date, b"tmt");
        let secret_signing = hmac_sha256(&secret_service, b"tc3_request");
        let signature =
            super::signing::hex(&hmac_sha256(&secret_signing, string_to_sign.as_bytes()));
        let authorization = format!(
            "TC3-HMAC-SHA256 Credential={secret_id}/{scope}, SignedHeaders={signed_headers}, Signature={signature}"
        );
        let headers = HashMap::from([
            ("Authorization".to_string(), authorization),
            (
                "Content-Type".to_string(),
                "application/json; charset=utf-8".to_string(),
            ),
            ("Host".to_string(), host.to_string()),
            ("X-TC-Action".to_string(), "TextTranslate".to_string()),
            ("X-TC-Timestamp".to_string(), timestamp.to_string()),
            ("X-TC-Version".to_string(), "2018-03-21".to_string()),
            ("X-TC-Region".to_string(), self.region.clone()),
        ]);
        let response = self
            .http_client
            .post(&format!("https://{host}"), headers, payload)
            .await
            .map_err(|error| AppError::Other(format!("HTTP request failed: {error}")))?;
        if response.status != 200 {
            return Err(AppError::Other(format!(
                "Tencent TMT returned status {}",
                response.status
            )));
        }
        let json: Value = serde_json::from_str(&response.body)?;
        if let Some(error) = json.get("Response").and_then(|value| value.get("Error")) {
            return Err(AppError::Other(format!(
                "Tencent TMT error {}: {}",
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
        let result = json
            .get("Response")
            .and_then(|value| value.get("TargetText"))
            .and_then(Value::as_str)
            .filter(|text| !text.is_empty())
            .ok_or_else(|| AppError::Other("Empty translation result from Tencent TMT".into()))?;
        Ok(TranslationResult::success(
            self.id(),
            result.to_string(),
            None,
            None,
        ))
    }
}

fn required(credentials: &HashMap<String, String>, key: &str, label: &str) -> Result<String> {
    credentials
        .get(key)
        .map(|value| value.trim())
        .filter(|value| !value.is_empty())
        .map(str::to_string)
        .ok_or_else(|| AppError::Other(format!("Missing {label}")))
}

fn tencent_language(language: &str) -> &str {
    match language.to_ascii_lowercase().as_str() {
        "" | "auto" => "auto",
        "zh" | "zh-cn" | "zh-hans" => "zh",
        "zh-tw" | "zh-hant" => "zh-TW",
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
            _: &str,
            _: HashMap<String, String>,
            _: String,
        ) -> anyhow::Result<HttpResponse> {
            Ok(self.0.clone())
        }
        async fn get(&self, _: &str, _: HashMap<String, String>) -> anyhow::Result<HttpResponse> {
            unreachable!()
        }
    }

    #[tokio::test]
    async fn parses_tencent_tmt_translation_response() {
        let provider = TencentTranslateProvider::new(Arc::new(MockHttpClient(HttpResponse {
            status: 200,
            body: r#"{"Response":{"TargetText":"你好"}}"#.into(),
            headers: HashMap::new(),
        })));
        let provider = provider
            .with_credentials(&HashMap::from([
                ("secret_id".into(), "id".into()),
                ("secret_key".into(), "key".into()),
            ]))
            .unwrap();
        let result = provider
            .translate(&TranslationRequest {
                text: "hello".into(),
                source_lang: "en".into(),
                target_lang: "zh-CN".into(),
            })
            .await
            .unwrap();
        assert_eq!(result.translated_text, "你好");
        assert_eq!(tencent_language("zh-TW"), "zh-TW");
    }
}
