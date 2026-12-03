mod azure_vision;
mod baidu_ocr;
mod google_cloud_vision;
mod paddle_ocr;
mod system_ocr;
#[cfg(any(
    target_os = "linux",
    all(target_os = "macos", feature = "tesseract-ocr")
))]
mod tesseract;

pub use azure_vision::AzureVisionOcrProvider;
pub use baidu_ocr::BaiduOcrProvider;
pub use google_cloud_vision::GoogleCloudVisionOcrProvider;
pub use paddle_ocr::PaddleOcrProvider;
pub use system_ocr::SystemOcrProvider;
#[cfg(any(
    target_os = "linux",
    all(target_os = "macos", feature = "tesseract-ocr")
))]
pub use tesseract::TesseractProvider;
