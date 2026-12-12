use crate::application::providers::common::{CredentialField, Provider};
use crate::application::providers::translation::TranslationProvider;
use crate::application::providers::HttpClient;
use crate::domain::translation::{TranslationRequest, TranslationResult};
use crate::{AppError, Result};
use async_trait::async_trait;
use serde::Deserialize;
use std::collections::HashMap;
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::Arc;

use super::signing::sha256_hex;

static SALT_COUNTER: AtomicU64 = AtomicU64::new(1);

/// Youdao Zhiyun Text Translation API v3 provider.
///
/// Requires an App Key and App Secret from Youdao Zhiyun (`https://ai.youdao.com/`).
/// Requests are signed with SHA-256 (`signType=v3`).
#[derive(Clone)]
pub struct YoudaoTranslateProvider {
    http_client: Arc<dyn HttpClient>,
    app_key: Option<String>,
    app_secret: Option<String>,
}

impl YoudaoTranslateProvider {
    pub fn new(http_client: Arc<dyn HttpClient>) -> Self {
        Self {
            http_client,
            app_key: None,
            app_secret: None,
        }
    }

    pub fn configure(&mut self, app_key: String, app_secret: String) {
        self.app_key = Some(app_key);
        self.app_secret = Some(app_secret);
    }

    fn sign(app_key: &str, query: &str, salt: &str, curtime: &str, app_secret: &str) -> String {
        let input = truncate_input(query);
        sha256_hex(format!("{app_key}{input}{salt}{curtime}{app_secret}").as_bytes())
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
        self.app_key.is_some() && self.app_secret.is_some()
    }

    fn requires_api_key(&self) -> bool {
        true
    }

    fn credential_fields(&self) -> Vec<CredentialField> {
        vec![
            CredentialField::new("app_key", "App Key", false),
            CredentialField::new("app_secret", "App Secret", true),
        ]
    }

    fn reconfigure_credentials(&mut self, credentials: &HashMap<String, String>) -> Result<()> {
        let app_key = required(credentials, "app_key")?;
        let app_secret = required(credentials, "app_secret")?;
        self.configure(app_key, app_secret);
        Ok(())
    }
}

#[derive(Deserialize)]
struct YoudaoResponse {
    translation: Option<Vec<String>>,
    #[serde(rename = "errorCode", alias = "error_code")]
    error_code: Option<String>,
    #[serde(rename = "errorMessage", alias = "error_msg")]
    error_msg: Option<String>,
}

#[async_trait]
impl TranslationProvider for YoudaoTranslateProvider {
    fn with_credentials(
        &self,
        credentials: &HashMap<String, String>,
    ) -> Result<Arc<dyn TranslationProvider>> {
        let mut replacement = self.clone();
        replacement.reconfigure_credentials(credentials)?;
        Ok(Arc::new(replacement))
    }

    async fn translate(&self, request: &TranslationRequest) -> Result<TranslationResult> {
        let app_key = self
            .app_key
            .as_deref()
            .ok_or_else(|| AppError::Other("Youdao App Key not configured".to_string()))?;
        let app_secret = self
            .app_secret
            .as_deref()
            .ok_or_else(|| AppError::Other("Youdao App Secret not configured".to_string()))?;

        let curtime = chrono::Utc::now().timestamp().to_string();
        let salt = format!(
            "{}-{}",
            chrono::Utc::now().timestamp_nanos_opt().unwrap_or_default(),
            SALT_COUNTER.fetch_add(1, Ordering::Relaxed)
        );
        let sign = Self::sign(app_key, &request.text, &salt, &curtime, app_secret);

        let headers = HashMap::from([(
            "Content-Type".to_string(),
            "application/x-www-form-urlencoded".to_string(),
        )]);
        let body = [
            ("q", request.text.as_str()),
            ("from", youdao_language(&request.source_lang)),
            ("to", youdao_language(&request.target_lang)),
            ("appKey", app_key),
            ("salt", salt.as_str()),
            ("sign", sign.as_str()),
            ("signType", "v3"),
            ("curtime", curtime.as_str()),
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

        let response = self
            .http_client
            .post("https://openapi.youdao.com/api", headers, body)
            .await
            .map_err(|error| AppError::Other(format!("HTTP request failed: {error}")))?;

        if response.status != 200 {
            return Err(AppError::Other(format!(
                "Youdao Translate API returned status {}: {}",
                response.status, response.body
            )));
        }

        let result: YoudaoResponse = serde_json::from_str(&response.body)?;
        if let Some(code) = result.error_code.as_deref().filter(|code| *code != "0") {
            let message = result
                .error_msg
                .unwrap_or_else(|| youdao_error_message(code).to_string());
            return match code {
                "108" | "202" => Err(AppError::Unauthorized(format!(
                    "Youdao Translate API error {code}: {message}"
                ))),
                "411" | "412" => Err(AppError::RateLimited(format!(
                    "Youdao Translate API error {code}: {message}"
                ))),
                _ => Err(AppError::Other(format!(
                    "Youdao Translate API error {code}: {message}"
                ))),
            };
        }

        let translated_text = result
            .translation
            .map(|translations| translations.join("\n"))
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

fn required(credentials: &HashMap<String, String>, field: &str) -> Result<String> {
    credentials
        .get(field)
        .map(|value| value.trim())
        .filter(|value| !value.is_empty())
        .map(str::to_string)
        .ok_or_else(|| AppError::Other(format!("Missing {field}")))
}

fn truncate_input(query: &str) -> String {
    let chars: Vec<char> = query.chars().collect();
    let len = chars.len();
    if len <= 20 {
        query.to_string()
    } else {
        let prefix: String = chars[..10].iter().collect();
        let suffix: String = chars[len - 10..].iter().collect();
        format!("{prefix}{len}{suffix}")
    }
}

fn youdao_error_message(code: &str) -> &'static str {
    match code {
        "101" => "Missing required parameters",
        "102" => "Unsupported language",
        "103" => "Text is too long",
        "108" => "Invalid App Key",
        "110" => "No bound text translation service for this app",
        "111" => "Invalid developer account",
        "113" => "Query text cannot be empty",
        "202" => "Signature verification failed; check App Key and App Secret",
        "206" => "Invalid timestamp",
        "207" => "Duplicate request",
        "401" => "Insufficient account balance",
        "411" | "412" => "Rate limit exceeded",
        _ => "Translation request failed",
    }
}

fn youdao_language(language: &str) -> &str {
    match language.to_ascii_lowercase().as_str() {
        "" | "auto" => "auto",
        "zh" | "zh-cn" | "zh-hans" => "zh-CHS",
        "zh-tw" | "zh-hant" => "zh-CHT",
        "en" => "en",
        "ja" => "ja",
        "ko" => "ko",
        "fr" => "fr",
        "ru" => "ru",
        "es" => "es",
        "de" => "de",
        "pt" => "pt",
        "it" => "it",
        "ar" => "ar",
        _ => language,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::application::providers::HttpResponse;
    use std::sync::Mutex;

    struct RecordingHttpClient {
        response: HttpResponse,
        requests: Mutex<Vec<(String, String)>>,
    }

    impl RecordingHttpClient {
        fn new(response: HttpResponse) -> Self {
            Self {
                response,
                requests: Mutex::new(Vec::new()),
            }
        }
    }

    #[async_trait]
    impl HttpClient for RecordingHttpClient {
        async fn post(
            &self,
            url: &str,
            _headers: HashMap<String, String>,
            body: String,
        ) -> anyhow::Result<HttpResponse> {
            self.requests.lock().unwrap().push((url.to_string(), body));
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

    #[test]
    fn requires_app_key_and_app_secret_credentials() {
        let client = Arc::new(RecordingHttpClient::new(HttpResponse {
            status: 200,
            body: "{}".to_string(),
            headers: HashMap::new(),
        }));
        let provider = YoudaoTranslateProvider::new(client);

        assert_eq!(provider.id(), "youdao-translate");
        assert!(provider.requires_api_key());
        assert!(!provider.is_configured());
        let fields = provider.credential_fields();
        assert_eq!(fields.len(), 2);
        assert_eq!(fields[0].name, "app_key");
        assert!(!fields[0].secret);
        assert_eq!(fields[1].name, "app_secret");
        assert!(fields[1].secret);

        let configured = provider
            .with_credentials(&HashMap::from([
                ("app_key".to_string(), " my-app-key ".to_string()),
                ("app_secret".to_string(), " my-app-secret ".to_string()),
            ]))
            .unwrap();
        assert!(configured.is_configured());
    }

    #[test]
    fn truncates_long_queries_by_character_count_for_v3_signing() {
        assert_eq!(truncate_input("hello world"), "hello world");
        assert_eq!(
            truncate_input("您好，欢迎再次使用有道智云文本翻译API接口服务"),
            "您好，欢迎再次使用有24本翻译API接口服务"
        );
        let expected_sign = sha256_hex(
            "app123您好，欢迎再次使用有24本翻译API接口服务salt-11700000000secret456".as_bytes(),
        );
        assert_eq!(
            YoudaoTranslateProvider::sign(
                "app123",
                "您好，欢迎再次使用有道智云文本翻译API接口服务",
                "salt-1",
                "1700000000",
                "secret456",
            ),
            expected_sign
        );
    }

    #[tokio::test]
    async fn translates_with_signed_youdao_zhiyun_v3_request() {
        let client = Arc::new(RecordingHttpClient::new(HttpResponse {
            status: 200,
            body: r#"{"errorCode":"0","translation":["你好世界"]}"#.to_string(),
            headers: HashMap::new(),
        }));
        let provider = YoudaoTranslateProvider::new(client.clone())
            .with_credentials(&HashMap::from([
                ("app_key".to_string(), "demo-app-key".to_string()),
                ("app_secret".to_string(), "demo-app-secret".to_string()),
            ]))
            .unwrap();

        let result = provider
            .translate(&TranslationRequest {
                text: "hello world".to_string(),
                source_lang: "en".to_string(),
                target_lang: "zh-CN".to_string(),
            })
            .await
            .unwrap();

        assert_eq!(result.translated_text, "你好世界");
        let requests = client.requests.lock().unwrap();
        assert_eq!(requests.len(), 1);
        assert_eq!(requests[0].0, "https://openapi.youdao.com/api");
        let params: HashMap<String, String> = requests[0]
            .1
            .split('&')
            .filter_map(|pair| pair.split_once('='))
            .map(|(k, v)| (k.to_string(), urlencoding::decode(v).unwrap().into_owned()))
            .collect();
        assert_eq!(params.get("q").map(String::as_str), Some("hello world"));
        assert_eq!(params.get("from").map(String::as_str), Some("en"));
        assert_eq!(params.get("to").map(String::as_str), Some("zh-CHS"));
        assert_eq!(
            params.get("appKey").map(String::as_str),
            Some("demo-app-key")
        );
        assert_eq!(params.get("signType").map(String::as_str), Some("v3"));
        let expected_sign = YoudaoTranslateProvider::sign(
            "demo-app-key",
            "hello world",
            params.get("salt").unwrap(),
            params.get("curtime").unwrap(),
            "demo-app-secret",
        );
        assert_eq!(params.get("sign"), Some(&expected_sign));
    }

    #[tokio::test]
    async fn reports_youdao_zhiyun_api_errors() {
        let client = Arc::new(RecordingHttpClient::new(HttpResponse {
            status: 200,
            body: r#"{"errorCode":"202"}"#.to_string(),
            headers: HashMap::new(),
        }));
        let provider = YoudaoTranslateProvider::new(client)
            .with_credentials(&HashMap::from([
                ("app_key".to_string(), "demo-app-key".to_string()),
                ("app_secret".to_string(), "wrong-secret".to_string()),
            ]))
            .unwrap();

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
        assert!(error.contains("202"), "{error}");
    }

    #[tokio::test]
    async fn rejects_translation_before_credentials_are_configured() {
        let client = Arc::new(RecordingHttpClient::new(HttpResponse {
            status: 200,
            body: r#"{"errorCode":"0","translation":["你好"]}"#.to_string(),
            headers: HashMap::new(),
        }));
        let provider = YoudaoTranslateProvider::new(client);

        let error = provider
            .translate(&TranslationRequest {
                text: "hello".to_string(),
                source_lang: "en".to_string(),
                target_lang: "zh-CN".to_string(),
            })
            .await
            .unwrap_err()
            .to_string();

        assert!(error.contains("not configured"), "{error}");
    }

    #[test]
    fn maps_chinese_and_auto_language_codes() {
        assert_eq!(youdao_language("auto"), "auto");
        assert_eq!(youdao_language("zh-CN"), "zh-CHS");
        assert_eq!(youdao_language("zh-TW"), "zh-CHT");
    }
}
