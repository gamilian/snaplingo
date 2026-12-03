use crate::application::providers::common::Provider;
use crate::application::providers::translation::TranslationProvider;
use crate::application::providers::HttpClient;
use crate::domain::translation::{TranslationRequest, TranslationResult};
use crate::{AppError, Result};
use async_trait::async_trait;
use serde_json::Value;
use std::collections::HashMap;
use std::sync::Arc;

/// Uses Bing's public translator page endpoint without an API key. The web
/// endpoint is not a supported developer API and may change or impose limits.
pub struct MicrosoftTranslateProvider {
    http_client: Arc<dyn HttpClient>,
}

impl MicrosoftTranslateProvider {
    pub fn new(http_client: Arc<dyn HttpClient>) -> Self {
        Self { http_client }
    }
}

impl Provider for MicrosoftTranslateProvider {
    fn id(&self) -> &str {
        "microsoft-translate"
    }

    fn name(&self) -> &str {
        "微软翻译"
    }

    fn is_configured(&self) -> bool {
        true
    }

    fn requires_api_key(&self) -> bool {
        false
    }
}

struct BingCredentials {
    key: String,
    token: String,
    ig: String,
    iid: String,
}

impl MicrosoftTranslateProvider {
    async fn fetch_credentials(&self, base: &str) -> Result<BingCredentials> {
        let mut headers = browser_headers();
        headers.insert(
            "Accept".to_string(),
            "text/html,application/xhtml+xml".to_string(),
        );
        let page_url = format!("{base}/translator");
        let response = self
            .http_client
            .get(&page_url, headers)
            .await
            .map_err(|error| {
                AppError::Other(format!("Bing translator page request failed: {error}"))
            })?;
        if response.status != 200 {
            return Err(AppError::Other(format!(
                "Bing translator page returned status {}",
                response.status
            )));
        }

        let (key, token) = parse_abuse_helper(&response.body)
            .ok_or_else(|| AppError::Other("Unable to parse Bing translation token".to_string()))?;
        let ig = find_quoted_value(&response.body, "IG", ':')
            .ok_or_else(|| AppError::Other("Unable to parse Bing IG value".to_string()))?;
        let iid = find_quoted_value(&response.body, "data-iid", '=')
            .or_else(|| find_quoted_value(&response.body, "IID", ':'))
            .ok_or_else(|| AppError::Other("Unable to parse Bing IID value".to_string()))?;

        Ok(BingCredentials {
            key,
            token,
            ig,
            iid,
        })
    }

    async fn translate_on_host(
        &self,
        request: &TranslationRequest,
        base: &str,
    ) -> Result<TranslationResult> {
        let credentials = self.fetch_credentials(base).await?;
        let url = format!(
            "{base}/ttranslatev3?IG={}&IID={}",
            urlencoding::encode(&credentials.ig),
            urlencoding::encode(&credentials.iid)
        );
        let body = format!(
            "fromLang={}&to={}&text={}&token={}&key={}",
            urlencoding::encode(&bing_language(&request.source_lang)),
            urlencoding::encode(&bing_language(&request.target_lang)),
            urlencoding::encode(&request.text),
            urlencoding::encode(&credentials.token),
            urlencoding::encode(&credentials.key),
        );
        let mut headers = browser_headers();
        headers.insert(
            "Content-Type".to_string(),
            "application/x-www-form-urlencoded".to_string(),
        );
        headers.insert("Referer".to_string(), format!("{base}/translator"));
        headers.insert("Origin".to_string(), base.to_string());
        let response = self
            .http_client
            .post(&url, headers, body)
            .await
            .map_err(|error| {
                AppError::Other(format!("Bing translation request failed: {error}"))
            })?;
        if response.status != 200 {
            return Err(AppError::Other(format!(
                "Bing Translate API returned status {}: {}",
                response.status, response.body
            )));
        }
        if response.body.trim().is_empty() {
            return Err(AppError::Other(
                "Bing returned an empty response".to_string(),
            ));
        }

        let json: Value = serde_json::from_str(&response.body)?;
        let result = json
            .as_array()
            .and_then(|results| results.first())
            .ok_or_else(|| AppError::Other("Invalid response from Bing Translate".to_string()))?;
        if let Some(status) = result.get("statusCode").and_then(Value::as_i64) {
            let message = result
                .get("errorMessage")
                .and_then(Value::as_str)
                .unwrap_or("Unknown error");
            return Err(AppError::Other(format!(
                "Bing Translate API error {status}: {message}"
            )));
        }
        let translated_text = result
            .get("translations")
            .and_then(Value::as_array)
            .and_then(|translations| translations.first())
            .and_then(|translation| translation.get("text"))
            .and_then(Value::as_str)
            .filter(|text| !text.is_empty())
            .ok_or_else(|| AppError::Other("Empty translation result from Bing".to_string()))?;
        let detected_language = result
            .get("detectedLanguage")
            .and_then(|language| language.get("language"))
            .and_then(Value::as_str)
            .map(str::to_string);

        Ok(TranslationResult::success(
            self.id(),
            translated_text.to_string(),
            detected_language,
            None,
        ))
    }
}

#[async_trait]
impl TranslationProvider for MicrosoftTranslateProvider {
    async fn translate(&self, request: &TranslationRequest) -> Result<TranslationResult> {
        let mut last_error = String::from("Bing translation failed");
        for base in ["https://cn.bing.com", "https://www.bing.com"] {
            match self.translate_on_host(request, base).await {
                Ok(result) => return Ok(result),
                Err(error) => last_error = error.to_string(),
            }
        }
        Err(AppError::Other(last_error))
    }
}

fn browser_headers() -> HashMap<String, String> {
    HashMap::from([
        (
            "User-Agent".to_string(),
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36".to_string(),
        ),
        ("Accept-Language".to_string(), "zh-CN,zh;q=0.9,en;q=0.8".to_string()),
    ])
}

fn bing_language(language: &str) -> String {
    match language.to_ascii_lowercase().as_str() {
        "" | "auto" => "auto-detect".to_string(),
        "zh" | "zh-cn" | "zh-hans" => "zh-Hans".to_string(),
        "zh-tw" | "zh-hant" => "zh-Hant".to_string(),
        _ => language.to_string(),
    }
}

fn find_quoted_value(text: &str, marker: &str, separator: char) -> Option<String> {
    let mut from = 0;
    while let Some(index) = text[from..].find(marker) {
        let mut cursor = from + index + marker.len();
        skip_whitespace(text, &mut cursor);
        if text[cursor..].starts_with(['"', '\'']) {
            let quote = text.as_bytes()[cursor] as char;
            cursor += 1;
            let end = text[cursor..].find(quote)? + cursor;
            cursor = end + 1;
            skip_whitespace(text, &mut cursor);
        }
        if text[cursor..].starts_with(separator) {
            cursor += separator.len_utf8();
            skip_whitespace(text, &mut cursor);
            if text[cursor..].starts_with(['"', '\'']) {
                let quote = text.as_bytes()[cursor] as char;
                cursor += 1;
                let end = text[cursor..].find(quote)? + cursor;
                let value = &text[cursor..end];
                if !value.is_empty() {
                    return Some(value.to_string());
                }
            }
        }
        from = cursor.saturating_add(1);
        if from >= text.len() {
            return None;
        }
    }
    None
}

fn parse_abuse_helper(text: &str) -> Option<(String, String)> {
    let marker = "params_AbusePreventionHelper";
    let start = text.find(marker)? + marker.len();
    let mut cursor = start;
    skip_whitespace(text, &mut cursor);
    if text[cursor..].starts_with([':', '=']) {
        cursor += 1;
    }
    skip_whitespace(text, &mut cursor);
    if !text[cursor..].starts_with('[') {
        return None;
    }
    cursor += 1;
    skip_whitespace(text, &mut cursor);
    let digit_start = cursor;
    while text.as_bytes().get(cursor).is_some_and(u8::is_ascii_digit) {
        cursor += 1;
    }
    let key = text.get(digit_start..cursor)?;
    if key.is_empty() {
        return None;
    }
    skip_whitespace(text, &mut cursor);
    if !text[cursor..].starts_with(',') {
        return None;
    }
    cursor += 1;
    skip_whitespace(text, &mut cursor);
    if !text[cursor..].starts_with('"') {
        return None;
    }
    cursor += 1;
    let token_end = text[cursor..].find('"')? + cursor;
    let token = &text[cursor..token_end];
    (!token.is_empty()).then(|| (key.to_string(), token.to_string()))
}

fn skip_whitespace(text: &str, cursor: &mut usize) {
    while text
        .as_bytes()
        .get(*cursor)
        .is_some_and(u8::is_ascii_whitespace)
    {
        *cursor += 1;
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::application::providers::HttpResponse;
    use std::sync::Mutex;

    struct MockHttpClient {
        responses: Mutex<Vec<HttpResponse>>,
        requests: Mutex<Vec<(String, HashMap<String, String>, String)>>,
    }

    impl MockHttpClient {
        fn new(responses: Vec<HttpResponse>) -> Self {
            Self {
                responses: Mutex::new(responses),
                requests: Mutex::new(Vec::new()),
            }
        }

        fn next_response(&self) -> HttpResponse {
            self.responses.lock().unwrap().remove(0)
        }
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
                .push((url.to_string(), headers, body));
            Ok(self.next_response())
        }

        async fn get(
            &self,
            url: &str,
            headers: HashMap<String, String>,
        ) -> anyhow::Result<HttpResponse> {
            self.requests
                .lock()
                .unwrap()
                .push((url.to_string(), headers, String::new()));
            Ok(self.next_response())
        }
    }

    fn response(body: &str) -> HttpResponse {
        HttpResponse {
            status: 200,
            body: body.to_string(),
            headers: HashMap::new(),
        }
    }

    #[tokio::test]
    async fn fetches_bing_web_token_and_translates() {
        let client = Arc::new(MockHttpClient::new(vec![
            response(
                r#"params_AbusePreventionHelper = [12345, "token-value"]; IG: "ig-value"; data-iid="translator.5023";"#,
            ),
            response(
                r#"[{"detectedLanguage":{"language":"fr"},"translations":[{"text":"Hello"}]}]"#,
            ),
        ]));
        let provider = MicrosoftTranslateProvider::new(client.clone());
        let result = provider
            .translate(&TranslationRequest {
                text: "Bonjour".to_string(),
                source_lang: "auto".to_string(),
                target_lang: "en".to_string(),
            })
            .await
            .unwrap();

        assert_eq!(result.translated_text, "Hello");
        assert_eq!(result.detected_language.as_deref(), Some("fr"));
        let requests = client.requests.lock().unwrap();
        assert_eq!(requests.len(), 2);
        assert!(requests[0].0.starts_with("https://cn.bing.com/translator"));
        assert!(requests[1]
            .0
            .starts_with("https://cn.bing.com/ttranslatev3?IG=ig-value"));
        assert!(requests[1].2.contains("fromLang=auto-detect"));
        assert!(requests[1].2.contains("to=en"));
        assert!(requests[1].2.contains("text=Bonjour"));
    }

    #[tokio::test]
    async fn retries_the_global_bing_host_when_the_regional_page_cannot_be_parsed() {
        let client = Arc::new(MockHttpClient::new(vec![
            response("regional page unavailable"),
            response(
                r#"params_AbusePreventionHelper = [12345, "token-value"]; IG: "ig-value"; data-iid="translator.5023";"#,
            ),
            response(r#"[{"translations":[{"text":"Hello"}]}]"#),
        ]));
        let provider = MicrosoftTranslateProvider::new(client.clone());
        let result = provider
            .translate(&TranslationRequest {
                text: "Bonjour".to_string(),
                source_lang: "fr".to_string(),
                target_lang: "en".to_string(),
            })
            .await
            .unwrap();

        assert_eq!(result.translated_text, "Hello");
        let requests = client.requests.lock().unwrap();
        assert!(requests[0].0.starts_with("https://cn.bing.com/"));
        assert!(requests[1].0.starts_with("https://www.bing.com/translator"));
        assert!(requests[2]
            .0
            .starts_with("https://www.bing.com/ttranslatev3"));
    }

    #[test]
    fn maps_chinese_language_codes_and_parses_bing_fields() {
        assert_eq!(bing_language("zh-CN"), "zh-Hans");
        assert_eq!(bing_language("zh-TW"), "zh-Hant");
        assert_eq!(bing_language("auto"), "auto-detect");
        assert_eq!(
            parse_abuse_helper("params_AbusePreventionHelper = [12345, \"token\"]"),
            Some(("12345".to_string(), "token".to_string()))
        );
        assert_eq!(
            find_quoted_value("IG: \"value\"", "IG", ':'),
            Some("value".into())
        );
        assert_eq!(
            find_quoted_value("data-iid=\"translator.1\"", "data-iid", '='),
            Some("translator.1".into())
        );
    }
}
