use crate::application::providers::common::{CredentialField, Provider};
use crate::application::providers::translation::TranslationProvider;
use crate::application::providers::HttpClient;
use crate::domain::translation::{TranslationRequest, TranslationResult};
use crate::{AppError, Result};
use async_trait::async_trait;
use base64::engine::general_purpose::STANDARD;
use base64::Engine;
use std::collections::{BTreeMap, HashMap};
use std::sync::Arc;

use super::signing::hmac_sha1;

#[derive(Clone)]
pub struct AlibabaTranslateProvider {
    http_client: Arc<dyn HttpClient>,
    access_key_id: Option<String>,
    access_key_secret: Option<String>,
}

impl AlibabaTranslateProvider {
    pub fn new(http_client: Arc<dyn HttpClient>) -> Self {
        Self {
            http_client,
            access_key_id: None,
            access_key_secret: None,
        }
    }
}

impl Provider for AlibabaTranslateProvider {
    fn id(&self) -> &str {
        "alibaba-translate"
    }
    fn name(&self) -> &str {
        "阿里云机器翻译"
    }
    fn is_configured(&self) -> bool {
        self.access_key_id.is_some() && self.access_key_secret.is_some()
    }
    fn requires_api_key(&self) -> bool {
        true
    }
    fn credential_fields(&self) -> Vec<CredentialField> {
        vec![
            CredentialField::new("access_key_id", "AccessKey ID", false),
            CredentialField::new("access_key_secret", "AccessKey Secret", true),
        ]
    }
    fn reconfigure_credentials(&mut self, credentials: &HashMap<String, String>) -> Result<()> {
        self.access_key_id = Some(required(credentials, "access_key_id")?);
        self.access_key_secret = Some(required(credentials, "access_key_secret")?);
        Ok(())
    }
}

#[async_trait]
impl TranslationProvider for AlibabaTranslateProvider {
    fn with_credentials(
        &self,
        credentials: &HashMap<String, String>,
    ) -> Result<Arc<dyn TranslationProvider>> {
        let mut replacement = self.clone();
        replacement.reconfigure_credentials(credentials)?;
        Ok(Arc::new(replacement))
    }

    async fn translate(&self, request: &TranslationRequest) -> Result<TranslationResult> {
        let access_key_id = self
            .access_key_id
            .as_deref()
            .ok_or_else(|| AppError::Other("Alibaba AccessKey ID not configured".into()))?;
        let access_key_secret = self
            .access_key_secret
            .as_deref()
            .ok_or_else(|| AppError::Other("Alibaba AccessKey Secret not configured".into()))?;
        let mut params = BTreeMap::from([
            ("Action".to_string(), "TranslateGeneral".to_string()),
            ("AccessKeyId".to_string(), access_key_id.to_string()),
            ("Format".to_string(), "JSON".to_string()),
            ("FormatType".to_string(), "text".to_string()),
            ("RegionId".to_string(), "cn-hangzhou".to_string()),
            ("Scene".to_string(), "general".to_string()),
            ("SignatureMethod".to_string(), "HMAC-SHA1".to_string()),
            ("SignatureNonce".to_string(), uuid_nonce()),
            ("SignatureVersion".to_string(), "1.0".to_string()),
            (
                "SourceLanguage".to_string(),
                alibaba_language(&request.source_lang).to_string(),
            ),
            ("SourceText".to_string(), request.text.clone()),
            (
                "TargetLanguage".to_string(),
                alibaba_language(&request.target_lang).to_string(),
            ),
            (
                "Timestamp".to_string(),
                chrono::Utc::now().format("%Y-%m-%dT%H:%M:%SZ").to_string(),
            ),
            ("Version".to_string(), "2018-10-12".to_string()),
        ]);
        let canonical = params
            .iter()
            .map(|(key, value)| format!("{}={}", rfc3986(key), rfc3986(value)))
            .collect::<Vec<_>>()
            .join("&");
        let string_to_sign = format!("POST&%2F&{}", rfc3986(&canonical));
        let signature = STANDARD.encode(hmac_sha1(
            format!("{access_key_secret}&").as_bytes(),
            string_to_sign.as_bytes(),
        ));
        params.insert("Signature".to_string(), signature);
        let body = params
            .iter()
            .map(|(key, value)| format!("{}={}", rfc3986(key), rfc3986(value)))
            .collect::<Vec<_>>()
            .join("&");
        let headers = HashMap::from([(
            "Content-Type".to_string(),
            "application/x-www-form-urlencoded".to_string(),
        )]);
        let response = self
            .http_client
            .post("https://mt.cn-hangzhou.aliyuncs.com/", headers, body)
            .await
            .map_err(|error| AppError::Other(format!("HTTP request failed: {error}")))?;
        if response.status != 200 {
            return Err(AppError::Other(format!(
                "Alibaba Translate returned status {}",
                response.status
            )));
        }
        let json: serde_json::Value = serde_json::from_str(&response.body)?;
        if let Some(message) = json.get("Message").and_then(serde_json::Value::as_str) {
            if json.get("Code").is_some() {
                return Err(AppError::Other(format!(
                    "Alibaba Translate error {}: {message}",
                    json.get("Code")
                        .and_then(serde_json::Value::as_str)
                        .unwrap_or("unknown")
                )));
            }
        }
        let translated = json
            .get("Data")
            .and_then(|data| data.get("Translated"))
            .and_then(serde_json::Value::as_str)
            .filter(|text| !text.is_empty())
            .ok_or_else(|| AppError::Other("Empty translation result from Alibaba".into()))?;
        Ok(TranslationResult::success(
            self.id(),
            translated.to_string(),
            None,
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

fn rfc3986(value: &str) -> String {
    let mut encoded = String::new();
    for byte in value.bytes() {
        if byte.is_ascii_alphanumeric() || matches!(byte, b'-' | b'_' | b'.' | b'~') {
            encoded.push(byte as char);
        } else {
            encoded.push_str(&format!("%{byte:02X}"));
        }
    }
    encoded
}

fn uuid_nonce() -> String {
    format!(
        "{}-{}",
        chrono::Utc::now().timestamp_nanos_opt().unwrap_or_default(),
        std::process::id()
    )
}

fn alibaba_language(language: &str) -> &str {
    match language.to_ascii_lowercase().as_str() {
        "" | "auto" => "auto",
        "zh-cn" | "zh-hans" => "zh",
        "zh-tw" | "zh-hant" => "zh_tw",
        "en" => "en",
        "ja" => "ja",
        "ko" => "ko",
        "fr" => "fr",
        "ru" => "ru",
        "es" => "es",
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
    async fn parses_alibaba_translation_response() {
        let provider = AlibabaTranslateProvider::new(Arc::new(MockHttpClient(HttpResponse {
            status: 200,
            body: r#"{"Data":{"Translated":"你好"}}"#.into(),
            headers: HashMap::new(),
        })));
        let provider = provider
            .with_credentials(&HashMap::from([
                ("access_key_id".into(), "id".into()),
                ("access_key_secret".into(), "secret".into()),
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
    }

    #[test]
    fn uses_rfc3986_encoding_for_signatures() {
        assert_eq!(rfc3986("a b!*'()"), "a%20b%21%2A%27%28%29");
        assert_eq!(alibaba_language("zh-CN"), "zh");
    }
}
