//! Scanning the system fonts opens every installed font file (over a thousand on a typical desktop): per render it
//! cost tens of milliseconds and hundreds of megabytes of short-lived allocations that glibc kept in per-thread arenas.
//! The scan runs once per process; a render with bundled faces adds them to a cheap copy of the index (metadata and
//! paths, never font data).

use std::collections::HashSet;
use std::sync::{Arc, OnceLock};

use usvg::fontdb::Database;

use super::metadata::available_font_families;
use super::types::RenderFontConfig;

pub(super) struct RenderFonts {
    pub database: Arc<Database>,
    /// Lower-case family names the database can resolve.
    pub families: Arc<HashSet<String>>,
    pub bundled_faces: usize,
}

struct FontIndex {
    database: Arc<Database>,
    families: Arc<HashSet<String>>,
}

impl FontIndex {
    fn new(database: Database) -> Self {
        let families = Arc::new(available_font_families(&database));

        Self {
            database: Arc::new(database),
            families,
        }
    }
}

static SYSTEM_FONTS: OnceLock<FontIndex> = OnceLock::new();
static NO_FONTS: OnceLock<FontIndex> = OnceLock::new();

pub(super) fn fonts_for(config: &RenderFontConfig) -> RenderFonts {
    let base = if config.load_system_fonts {
        system_fonts()
    } else {
        NO_FONTS.get_or_init(|| FontIndex::new(Database::new()))
    };

    if config.bundled_fonts.is_empty() {
        return RenderFonts {
            database: Arc::clone(&base.database),
            families: Arc::clone(&base.families),
            bundled_faces: 0,
        };
    }

    let mut database = (*base.database).clone();
    let before = database.faces().count();

    for font in &config.bundled_fonts {
        database.load_font_data(font.clone());
    }

    let bundled_faces = database.faces().count() - before;
    let families = Arc::new(available_font_families(&database));

    RenderFonts {
        database: Arc::new(database),
        families,
        bundled_faces,
    }
}

/// So the first render after launch does not wait for the scan.
pub fn warm_up_system_fonts() {
    std::thread::spawn(|| {
        system_fonts();
    });
}

fn system_fonts() -> &'static FontIndex {
    SYSTEM_FONTS.get_or_init(|| {
        let mut database = Database::new();
        database.load_system_fonts();

        FontIndex::new(database)
    })
}
