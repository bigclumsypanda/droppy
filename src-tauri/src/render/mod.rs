//! The only module that knows `resvg`, `usvg` and tiny-skia. Input must have passed the Droppy sanitizer: this is a
//! resource boundary, not a replacement for it.

mod cancellation;
mod fonts;
mod geometry;
mod metadata;
mod raster;
mod types;
mod validation;

pub use cancellation::RenderCancellationState;
pub use fonts::warm_up_system_fonts;
pub use raster::render_svg;
pub use types::{RenderError, RenderErrorCode, RenderRequest, RenderResult};

/// Part of thumbnail cache keys and raster results.
pub const RENDER_ENGINE_COMPATIBILITY_KEY: &str = "resvg-0.48.1+usvg-0.48.1";

/// Bounded before the canonical parser sees it.
pub const MAX_RENDER_INPUT_BYTES: usize = 16 * 1024 * 1024;
pub const MAX_RENDER_DIMENSION: u32 = 16_384;
pub const MAX_RENDER_PIXELS: u64 = 64 * 1024 * 1024;
/// Conservative estimate for the pixel buffer and encoder scratch space.
pub const MAX_RENDER_MEMORY_BYTES: u64 = 256 * 1024 * 1024;
/// A font payload is input too, bounded independently of the SVG.
pub const MAX_BUNDLED_FONT_BYTES: usize = 32 * 1024 * 1024;
pub const MAX_SINGLE_BUNDLED_FONT_BYTES: usize = 8 * 1024 * 1024;

/// Guards only against spam with IDs that never render; entries are removed when their render observes them.
pub const MAX_CANCELLED_JOBS: usize = 1024;

#[cfg(test)]
mod tests;
