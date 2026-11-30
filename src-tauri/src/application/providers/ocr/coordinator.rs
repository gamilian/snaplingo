use super::OcrProvider;
use crate::application::providers::{
    ProviderChangeNotifier, ProviderConfigStore, ProviderEventSink,
};
use crate::domain::events::DomainEvent;
use crate::domain::ocr::{infer_language_from_text, OcrRequest, OcrResult};
use crate::Result;
use chrono::Utc;
use std::collections::HashMap;
use std::sync::{Arc, Mutex};
use std::time::Instant;

/// Coordinator for managing OCR providers and operations.
///
/// This coordinator consolidates provider registration, activation management,
/// and OCR execution. It replaces the previous Registry + Service split with
/// a single cohesive component.
///
/// Unlike TranslationCoordinator, only ONE provider can be active at a time
/// (single-select pattern).
///
/// Concurrency model: Providers manage their own internal state.
/// Coordinator uses Mutex for active provider tracking.
pub struct OcrCoordinator {
    lifecycle: Arc<super::super::request_lifecycle::RequestLifecycle>,
    /// Map of provider ID to provider instance
    /// Providers are responsible for their own thread-safety
    providers: Mutex<HashMap<String, Arc<dyn OcrProvider>>>,
    /// Currently active provider ID (single-select)
    active_provider_id: Arc<Mutex<Option<String>>>,
    /// Configuration store for persisting active provider
    config_store: Arc<dyn ProviderConfigStore>,
    /// Optional event sink for publishing domain events
    event_sink: Option<Arc<dyn ProviderEventSink>>,
    change_notifier: Option<Arc<dyn ProviderChangeNotifier>>,
}

impl OcrCoordinator {
    pub(crate) fn commit_credentials(
        &self,
        provider_id: &str,
        credentials: &HashMap<String, String>,
        persist: impl FnOnce() -> Result<()>,
    ) -> Result<()> {
        let mut providers = self.providers.lock().unwrap();
        let current = providers
            .get(provider_id)
            .ok_or_else(|| format!("Provider not found: {provider_id}"))?;
        let replacement = current.with_credentials(credentials)?;
        persist()?;
        providers.insert(provider_id.to_string(), replacement);
        Ok(())
    }

    pub(crate) fn with_lifecycle(
        mut self,
        lifecycle: Arc<super::super::request_lifecycle::RequestLifecycle>,
    ) -> Self {
        self.lifecycle = lifecycle;
        self
    }

    /// Creates a new OcrCoordinator with the given config store.
    pub fn new(config_store: Arc<dyn ProviderConfigStore>) -> Self {
        Self {
            lifecycle: Arc::new(super::super::request_lifecycle::RequestLifecycle::default()),
            providers: Mutex::new(HashMap::new()),
            active_provider_id: Arc::new(Mutex::new(None)),
            config_store,
            event_sink: None,
            change_notifier: None,
        }
    }

    /// Attach an event sink for publishing domain events
    pub fn with_event_sink(mut self, event_sink: Arc<dyn ProviderEventSink>) -> Self {
        self.event_sink = Some(event_sink);
        self
    }

    /// Attach an event sink for publishing domain events.
    pub fn with_event_bus(self, event_sink: Arc<dyn ProviderEventSink>) -> Self {
        self.with_event_sink(event_sink)
    }

    pub fn with_change_notifier(
        mut self,
        change_notifier: Arc<dyn ProviderChangeNotifier>,
    ) -> Self {
        self.change_notifier = Some(change_notifier);
        self
    }

    /// Registers a new OCR provider.
    ///
    /// # Arguments
    ///
    /// * `provider` - The provider to register
    ///
    /// # Returns
    ///
    /// * `Result<()>` - Ok if successful, Err if a provider with the same ID already exists
    pub fn register<T: OcrProvider + 'static>(&self, provider: T) -> Result<()> {
        let id = provider.id().to_string();
        let mut providers = self.providers.lock().unwrap();
        if providers.contains_key(&id) {
            return Err(format!("Provider already registered: {}", id).into());
        }
        providers.insert(id, Arc::new(provider));
        Ok(())
    }

    /// Activates a provider by ID.
    ///
    /// This replaces any currently active provider (single-select pattern).
    /// The updated active provider is automatically persisted to the config file.
    ///
    /// # Arguments
    ///
    /// * `id` - The ID of the provider to activate
    ///
    /// # Returns
    ///
    /// * `Result<()>` - Ok if successful, Err if the provider doesn't exist or persistence fails
    pub fn activate(&self, id: &str) -> Result<()> {
        // Lock active first to serialize the entire activate operation
        let mut active = self.active_provider_id.lock().unwrap();

        // Validate provider exists
        let providers = self.providers.lock().unwrap();
        if !providers.contains_key(id) {
            return Err(format!("Provider not found: {}", id).into());
        }
        drop(providers);

        // Persist to disk
        self.config_store.save_active_ocr_provider(id)?;

        // Update memory only after successful persistence
        *active = Some(id.to_string());

        if let Some(notifier) = &self.change_notifier {
            notifier.providers_changed();
        }
        Ok(())
    }

    /// Returns the currently active provider.
    ///
    /// # Returns
    ///
    /// * `Option<Arc<dyn OcrProvider>>` - The active provider if one is set, None otherwise
    pub fn get_active(&self) -> Option<Arc<dyn OcrProvider>> {
        let active_id = self.active_provider_id.lock().unwrap();
        let providers = self.providers.lock().unwrap();
        active_id.as_ref().and_then(|id| providers.get(id).cloned())
    }

    /// Returns a list of all registered providers.
    ///
    /// # Returns
    ///
    /// * `Vec<Arc<dyn OcrProvider>>` - List of all registered providers
    pub fn list_all(&self) -> Vec<Arc<dyn OcrProvider>> {
        let mut providers = self
            .providers
            .lock()
            .unwrap()
            .values()
            .cloned()
            .collect::<Vec<_>>();
        let order = self
            .config_store
            .load_ocr_provider_order()
            .unwrap_or_default();
        providers.sort_by(|left, right| {
            let rank = |id: &str| {
                order
                    .iter()
                    .position(|saved| saved == id)
                    .unwrap_or(usize::MAX)
            };
            rank(left.id())
                .cmp(&rank(right.id()))
                .then_with(|| left.name().cmp(right.name()))
                .then_with(|| left.id().cmp(right.id()))
        });
        providers
    }

    /// Save display order independently of the single active OCR provider.
    pub fn reorder_providers(&self, ordered_ids: Vec<String>) -> Result<()> {
        let providers = self.providers.lock().unwrap();
        let mut expected = providers.keys().cloned().collect::<Vec<_>>();
        let mut received = ordered_ids.clone();
        expected.sort();
        received.sort();
        if expected != received {
            return Err(
                "OCR reorder must include each registered provider exactly once"
                    .to_string()
                    .into(),
            );
        }
        self.config_store.save_ocr_provider_order(&ordered_ids)?;
        drop(providers);
        if let Some(notifier) = &self.change_notifier {
            notifier.providers_changed();
        }
        Ok(())
    }

    /// Gets a specific provider by ID.
    ///
    /// # Arguments
    ///
    /// * `id` - The ID of the provider to retrieve
    ///
    /// # Returns
    ///
    /// * `Option<Arc<dyn OcrProvider>>` - The provider if found, None otherwise
    pub fn get(&self, id: &str) -> Option<Arc<dyn OcrProvider>> {
        let providers = self.providers.lock().unwrap();
        providers.get(id).cloned()
    }

    /// Restores the active provider from the config file.
    ///
    /// Uses System OCR when no selection is saved; skips unregistered IDs.
    pub fn restore_from_config(&self) -> Result<()> {
        let active_id = match self.config_store.load_active_ocr_provider() {
            Ok(id) => id,
            Err(crate::AppError::Config(_)) => "system-ocr".to_string(),
            Err(_) => return Ok(()),
        };
        // Lock order: active_provider_id first (consistent with activate)
        let mut active = self.active_provider_id.lock().unwrap();

        // Validate provider exists (short-lived providers lock)
        let providers = self.providers.lock().unwrap();
        if providers.contains_key(&active_id) {
            drop(providers); // Release before writing active
            *active = Some(active_id);
        }
        Ok(())
    }

    /// Recognizes text using the active provider.
    ///
    /// This method:
    /// 1. Gets the active provider
    /// 2. Calls the provider's recognize method
    /// 3. Returns the result
    ///
    /// # Arguments
    ///
    /// * `request` - The OCR request
    ///
    /// # Returns
    ///
    /// * `Result<OcrResult>` - Result from the active provider
    ///
    /// # Errors
    ///
    /// Returns an error if no provider is active.
    pub async fn recognize(&self, request: &OcrRequest) -> Result<OcrResult> {
        self.lifecycle
            .run(async {
                let start = Instant::now();

                // Get active provider (cloned Arc, no lock held)
                let provider_lock = self
                    .get_active()
                    .ok_or_else(|| "No active OCR provider".to_string())?;

                let provider_id = provider_lock.id().to_string();

                // Call provider's recognize method
                let mut result = {
                    let provider = &provider_lock;
                    provider.recognize_with_recovery(request).await?
                };
                result.provider_id = Some(provider_id.clone());
                if result.detected_language.is_none() {
                    result.detected_language = infer_language_from_text(&result.text);
                }

                // Publish domain event if event sink is attached
                if let Some(event_sink) = &self.event_sink {
                    event_sink.publish(DomainEvent::OcrCompleted {
                        request: request.clone(),
                        result: result.clone(),
                        provider_used: provider_id,
                        timestamp: Utc::now(),
                        duration_ms: start.elapsed().as_millis() as u64,
                    });
                }

                Ok(result)
            })
            .await
    }

    pub async fn recognize_image(&self, image_data: Vec<u8>) -> Result<OcrResult> {
        let request = OcrRequest {
            image_data,
            language: None,
        };

        self.recognize(&request).await
    }

    /// Reconfigures a provider's credentials at runtime.
    ///
    /// This allows hot-reloading of credentials without restarting the application.
    ///
    /// # Arguments
    ///
    /// * `provider_id` - The ID of the provider to reconfigure
    /// * `credentials` - HashMap mapping credential field names to their values
    ///
    /// # Returns
    ///
    /// * `Result<()>` - Ok if successful, Err if provider not found or reconfiguration fails
    pub fn reconfigure_provider(
        &self,
        provider_id: &str,
        credentials: &HashMap<String, String>,
    ) -> Result<()> {
        let result = self.commit_credentials(provider_id, credentials, || Ok(()));

        if let Err(ref e) = result {
            if let Some(event_sink) = &self.event_sink {
                event_sink.publish(DomainEvent::ProviderConfigurationFailed {
                    provider_id: provider_id.to_string(),
                    error_message: e.to_string(),
                    timestamp: Utc::now(),
                });
            }
        }

        result
    }
}
