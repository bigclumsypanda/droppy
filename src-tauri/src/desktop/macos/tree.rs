//! Each element is read in one trip (role, words, place, states and children together). A control is used its own
//! way (value set, pressed, expanded, selected) where it has one, else clicked. The menu bar is read too (macOS keeps
//! it off the window), and an open menu or pop-up first.

use objc2_core_foundation::{CFArray, CFBoolean, CFRetained, CFString, CFType};

use super::ax::{self, Element};
use super::cf;
use crate::desktop::{Acted, Action, Bounds, Control, ControlKind};

/// A huge tree (a browser page) is cut, not waited for.
const MAX_VISITED: usize = 4000;
const MAX_DEPTH: usize = 48;

const ROW_DEPTH: usize = 4;

const READ: [&str; 13] = [
    "AXRole",
    "AXSubrole",
    "AXTitle",
    "AXDescription",
    "AXValue",
    "AXPosition",
    "AXSize",
    "AXEnabled",
    "AXFocused",
    "AXExpanded",
    "AXDisclosing",
    "AXChildren",
    "AXSelected",
];

struct Read(Vec<Option<CFRetained<CFType>>>);

impl Read {
    fn value(&self, attribute: &str) -> Option<&CFType> {
        let place = READ.iter().position(|name| *name == attribute)?;

        self.0.get(place)?.as_deref()
    }

    fn text(&self, attribute: &str) -> Option<String> {
        self.value(attribute)
            .and_then(cf::text)
            .map(|text| plain(&text))
            .filter(|text| !text.is_empty())
    }

    fn flag(&self, attribute: &str) -> Option<bool> {
        self.value(attribute).and_then(cf::boolean)
    }
}

pub struct Tree {
    names: CFRetained<CFArray<CFString>>,
    kept: Vec<Element>,
    visited: usize,
    /// A context menu hangs on what it was opened on: told first.
    opened: Vec<Control>,
}

impl Tree {
    pub fn new() -> Self {
        let names: Vec<CFRetained<CFString>> = READ.iter().map(|name| ax::name(name)).collect();
        let names = CFArray::from_retained_objects(&names);

        Tree {
            names,
            kept: Vec::new(),
            visited: 0,
            opened: Vec::new(),
        }
    }

    pub fn controls(
        &mut self,
        pid: i32,
        frame: Bounds,
        title: &str,
        screen: Bounds,
    ) -> Result<Vec<Control>, String> {
        if !ax::trusted(false) {
            ax::trusted(true);

            return Err("Droppy may not read other programs' windows yet: let it in System Settings → Privacy & Security → Accessibility, then look again".into());
        }

        let program = ax::application(pid);

        // Chromium and Electron programs build their accessibility tree only when asked to.
        let _ = ax::set(&program, "AXManualAccessibility", CFBoolean::new(true));

        self.kept.clear();
        self.opened.clear();
        self.visited = 0;
        let mut controls = Vec::new();

        // A context menu or pop-up the program has open is a child of the program itself.
        for menu in ax::elements(&program, "AXChildren") {
            let read = self.read(&menu);

            if read.text("AXRole").as_deref() != Some("AXMenu") {
                continue;
            }

            let Some(bounds) = ax::bounds(read.value("AXPosition"), read.value("AXSize")) else {
                continue;
            };

            controls.push(Control {
                index: usize::MAX,
                kind: ControlKind::Heading,
                role: "open popup".into(),
                name: read.text("AXTitle").unwrap_or_default(),
                value: None,
                states: Vec::new(),
                bounds,
            });
            self.walk(&read, 0, &screen, &mut controls);
        }

        if let Some(bar) = ax::attribute(&program, "AXMenuBar")
            .as_deref()
            .and_then(ax::element_of)
        {
            self.menu_bar(&bar, &screen, &mut controls);
        }

        let window = ax::window(pid, &frame, title)
            .ok_or("the window has no controls the system can read")?;
        let root = self.read(&window);

        self.walk(&root, 0, &frame, &mut controls);

        let mut opened = std::mem::take(&mut self.opened);

        opened.append(&mut controls);

        Ok(opened)
    }

    fn menu_bar(&mut self, bar: &Element, screen: &Bounds, controls: &mut Vec<Control>) {
        let read = self.read(bar);

        for item in read
            .value("AXChildren")
            .map(ax::elements_of)
            .unwrap_or_default()
        {
            let item_read = self.read(&item);

            if let Some(control) = self.describe(&item, &item_read, screen) {
                controls.push(control);
            }

            if item_read.flag("AXSelected") == Some(true) {
                self.walk(&item_read, 0, screen, controls);
            }
        }
    }

    fn read(&self, element: &Element) -> Read {
        Read(ax::attributes(element, &self.names))
    }

    fn walk(&mut self, element: &Read, depth: usize, frame: &Bounds, controls: &mut Vec<Control>) {
        if depth > MAX_DEPTH {
            return;
        }

        let budget = MAX_VISITED.saturating_sub(self.visited);
        let mut children: Vec<(Element, Read)> = element
            .value("AXChildren")
            .map(ax::elements_of)
            .unwrap_or_default()
            .into_iter()
            .take(budget)
            .map(|child| {
                let read = self.read(&child);

                (child, read)
            })
            .collect();

        // Top to bottom, a strip before what it lies over: a browser keeps its toolbar after the page, which would leave the
        // address field past every line of the page.
        if depth == 0 {
            children.sort_by_key(|(_, read)| {
                ax::bounds(read.value("AXPosition"), read.value("AXSize"))
                    .map_or((i32::MAX, i32::MAX, i32::MAX), |at| (at.y, at.x, at.height))
            });
        }

        for (child, read) in children {
            self.visited += 1;

            if self.visited > MAX_VISITED {
                return;
            }

            let role = read.text("AXRole").unwrap_or_default();

            // A scroll bar's arrows and pages say nothing the window's own scrolling does not.
            if role == "AXScrollBar" {
                continue;
            }

            if role == "AXMenu" {
                if let Some(bounds) = ax::bounds(read.value("AXPosition"), read.value("AXSize")) {
                    let mut menu = vec![Control {
                        index: usize::MAX,
                        kind: ControlKind::Heading,
                        role: "open popup".into(),
                        name: read.text("AXTitle").unwrap_or_default(),
                        value: None,
                        states: Vec::new(),
                        bounds,
                    }];

                    self.walk(&read, depth + 1, &bounds, &mut menu);

                    // An item held for the Option key stands on its own item's very place, hidden: the first is kept.
                    let mut places: Vec<Bounds> = Vec::new();

                    menu.retain(|control| {
                        let seen = control.role == "menu item" && places.contains(&control.bounds);

                        places.push(control.bounds);

                        !seen
                    });
                    self.opened.append(&mut menu);
                }

                continue;
            }

            let row = role == "AXRow";

            if let Some(mut control) = self.describe(&child, &read, frame) {
                if row {
                    control.value = self.row_value(&read, &control.name).or(control.value);
                }

                controls.push(control);
            }

            let closed_submenu = role == "AXMenuItem" && read.flag("AXSelected") != Some(true);

            if !row && !closed_submenu {
                self.walk(&read, depth + 1, frame, controls);
            }
        }
    }

    fn describe(&mut self, element: &Element, read: &Read, frame: &Bounds) -> Option<Control> {
        let bounds = ax::bounds(read.value("AXPosition"), read.value("AXSize"))?;

        if bounds.is_empty() || !bounds.intersects(frame) {
            return None;
        }

        let role = read.text("AXRole")?;
        let subrole = read.text("AXSubrole").unwrap_or_default();
        let text_value = read.text("AXValue");
        let name = read
            .text("AXTitle")
            .or_else(|| read.text("AXDescription"))
            .or_else(|| {
                (role == "AXStaticText")
                    .then(|| text_value.clone())
                    .flatten()
            })
            .or_else(|| window_button(&subrole).map(str::to_string))
            .unwrap_or_default();
        // A menu's separator is an item without a name.
        if role == "AXMenuItem" && name.is_empty() {
            return None;
        }

        let kind = kind(&role, !name.is_empty())?;
        let mut states = Vec::new();

        if read.flag("AXFocused") == Some(true) {
            states.push("focused");
        }

        if read.flag("AXEnabled") == Some(false) {
            states.push("disabled");
        }

        if role == "AXCheckBox" || role == "AXRadioButton" {
            match read
                .value("AXValue")
                .and_then(cf::number)
                .map(|value| value as i64)
            {
                Some(1) => states.push("on"),
                Some(0) => states.push("off"),
                _ => {}
            }
        }

        if role == "AXMenuBarItem" {
            // Telling every closed menu title "collapsed" says nothing.
            if read.flag("AXSelected") == Some(true) {
                states.push("open");
            }
        } else {
            // Web pages tell nearly everything collapsed: only what opens says so. Every row of a list is told closed: a row
            // says only that it is open.
            let opens = matches!(
                role.as_str(),
                "AXButton"
                    | "AXMenuButton"
                    | "AXPopUpButton"
                    | "AXComboBox"
                    | "AXDisclosureTriangle"
            );

            match read
                .flag("AXExpanded")
                .or_else(|| read.flag("AXDisclosing"))
                .filter(|open| opens || (role == "AXRow" && *open))
            {
                Some(false) => states.push("collapsed"),
                Some(true) => states.push("expanded"),
                None => {}
            }
        }

        if read.flag("AXSelected") == Some(true)
            && matches!(
                role.as_str(),
                "AXRow" | "AXCell" | "AXRadioButton" | "AXTab"
            )
        {
            states.push("selected");
        }

        let value = match role.as_str() {
            "AXCheckBox" | "AXRadioButton" => None,
            "AXSlider" | "AXIncrementor" | "AXProgressIndicator" => read
                .value("AXValue")
                .and_then(cf::number)
                .map(|value| format!("{value}")),
            _ => text_value,
        }
        .filter(|value| *value != name);

        self.kept.push(element.clone());

        Some(Control {
            index: self.kept.len() - 1,
            kind,
            role: role_name(&role, &subrole),
            name,
            value,
            states,
            bounds,
        })
    }

    /// "WAV File · 197 KB", its name left out.
    fn row_value(&self, row: &Read, name: &str) -> Option<String> {
        let mut parts: Vec<String> = Vec::new();

        for cell in row
            .value("AXChildren")
            .map(ax::elements_of)
            .unwrap_or_default()
        {
            let words = self.words_in(&self.read(&cell), ROW_DEPTH);

            if let Some(words) = words.filter(|words| words != name && !parts.contains(words)) {
                parts.push(words);
            }
        }

        (!parts.is_empty()).then(|| parts.join(" · "))
    }

    /// A few levels down: in SwiftUI a cell holds a group holding a button that holds the words.
    fn words_in(&self, element: &Read, depth: usize) -> Option<String> {
        element
            .text("AXValue")
            .or_else(|| element.text("AXTitle"))
            .or_else(|| element.text("AXDescription"))
            .or_else(|| {
                (depth > 0).then(|| {
                    element
                        .value("AXChildren")
                        .map(ax::elements_of)
                        .unwrap_or_default()
                        .iter()
                        .find_map(|inner| self.words_in(&self.read(inner), depth - 1))
                })?
            })
    }

    pub fn act(
        &mut self,
        index: usize,
        action: Action,
        text: Option<&str>,
    ) -> Result<Acted, String> {
        let element = self
            .kept
            .get(index)
            .ok_or("that control is gone; look again")?
            .clone();
        let refused = |what: &str| format!("the program refused to {what} it");

        let done = match action {
            Action::Focus => {
                if !ax::set(&element, "AXFocused", CFBoolean::new(true)) {
                    return Err(refused("focus"));
                }

                "focused"
            }
            Action::Set => {
                if !ax::settable(&element, "AXValue") {
                    return point(&element);
                }

                // The field takes the keyboard too: an Enter pressed next goes to it.
                let _ = ax::set(&element, "AXFocused", CFBoolean::new(true));
                let value = CFString::from_str(text.unwrap_or(""));

                if !ax::set(&element, "AXValue", &value) {
                    return Err(refused("take the value into"));
                }

                "value set"
            }
            Action::Toggle => {
                if !ax::perform(&element, "AXPress") {
                    return point(&element);
                }

                "toggled"
            }
            Action::Expand | Action::Collapse => {
                let wanted = CFBoolean::new(action == Action::Expand);
                let attribute = ["AXExpanded", "AXDisclosing"]
                    .into_iter()
                    .find(|attribute| ax::settable(&element, attribute));

                match attribute {
                    Some(attribute) if ax::set(&element, attribute, wanted) => {}
                    _ if action == Action::Expand && ax::perform(&element, "AXShowMenu") => {}
                    _ => return point(&element),
                }

                if action == Action::Expand {
                    "expanded"
                } else {
                    "collapsed"
                }
            }
            Action::Select => {
                let selected = ax::settable(&element, "AXSelected")
                    && ax::set(&element, "AXSelected", CFBoolean::new(true));

                if !selected && !ax::perform(&element, "AXPick") {
                    return point(&element);
                }

                "selected"
            }
            // A menu's item is pressed, not clicked: the pointer's way to it crosses the items between and opens their
            // submenus, so the click would land in another submenu (or close the whole menu).
            Action::Click if is_menu_item(&element) && ax::perform(&element, "AXPress") => {
                if opens_submenu(&element) {
                    "pressed: its submenu is open"
                } else {
                    "pressed"
                }
            }
            _ => return point(&element),
        };

        Ok(Acted::Done(done.to_string()))
    }
}

fn role(element: &Element) -> Option<String> {
    ax::attribute(element, "AXRole").and_then(|role| cf::text(&role))
}

fn is_menu_item(element: &Element) -> bool {
    role(element).as_deref() == Some("AXMenuItem")
}

fn opens_submenu(element: &Element) -> bool {
    ax::elements(element, "AXChildren")
        .iter()
        .any(|child| role(child).as_deref() == Some("AXMenu"))
}

/// Scrolled into view first, at its middle as it is now; pressed when it has no place.
fn point(element: &Element) -> Result<Acted, String> {
    let _ = ax::perform(element, "AXScrollToVisible");

    match ax::frame(element).filter(|bounds| !bounds.is_empty()) {
        Some(bounds) => Ok(Acted::ClickAt(bounds.center())),
        None if ax::perform(element, "AXPress") => Ok(Acted::Done("invoked".into())),
        None => Err("it is not on the screen and cannot be pressed".into()),
    }
}

/// They have no title of their own.
fn window_button(subrole: &str) -> Option<&'static str> {
    Some(match subrole {
        "AXCloseButton" => "close window",
        "AXMinimizeButton" => "minimize window",
        "AXZoomButton" => "zoom window",
        "AXFullScreenButton" => "full screen",
        _ => return None,
    })
}

/// None for what is left out (unnamed containers, decoration).
fn kind(role: &str, named: bool) -> Option<ControlKind> {
    match role {
        "AXButton"
        | "AXCheckBox"
        | "AXRadioButton"
        | "AXPopUpButton"
        | "AXComboBox"
        | "AXTextField"
        | "AXTextArea"
        | "AXLink"
        | "AXMenuItem"
        | "AXMenuBarItem"
        | "AXMenuButton"
        | "AXSlider"
        | "AXIncrementor"
        | "AXDisclosureTriangle"
        | "AXRow"
        | "AXCell"
        | "AXTab"
        | "AXColorWell"
        | "AXDateField"
        | "AXWebArea" => Some(ControlKind::Interactive),
        "AXStaticText" | "AXImage" if named => Some(ControlKind::Label),
        "AXWindow" | "AXToolbar" | "AXMenuBar" | "AXMenu" | "AXGroup" | "AXTabGroup" | "AXList"
        | "AXOutline" | "AXTable" | "AXBrowser" | "AXSheet" | "AXDrawer" | "AXRadioGroup"
        | "AXSplitGroup"
            if named =>
        {
            Some(ControlKind::Heading)
        }
        _ => None,
    }
}

fn role_name(role: &str, subrole: &str) -> String {
    match (role, subrole) {
        ("AXRadioButton", "AXTabButton") => "tab".into(),
        ("AXCheckBox", "AXSwitch") => "switch".into(),
        ("AXTextField", "AXSearchField") => "search field".into(),
        ("AXCheckBox", _) => "checkbox".into(),
        ("AXRadioButton", _) => "radio".into(),
        ("AXPopUpButton" | "AXComboBox", _) => "combo box".into(),
        ("AXTextField" | "AXTextArea" | "AXDateField", _) => "field".into(),
        ("AXMenuBarItem", _) => crate::desktop::hands::MENU_BAR_ITEM.into(),
        ("AXMenuItem", _) => "menu item".into(),
        ("AXMenuButton" | "AXDisclosureTriangle", _) => "button".into(),
        ("AXIncrementor", _) => "spinner".into(),
        ("AXRow", _) => "list item".into(),
        ("AXWebArea", _) => "document".into(),
        ("AXStaticText", _) => "text".into(),
        ("AXMenuBar", _) => "menu bar".into(),
        ("AXOutline", _) => "tree".into(),
        ("AXTabGroup", _) => "tab".into(),
        ("AXSheet", _) => "dialog".into(),
        ("AXRadioGroup", _) => "group".into(),
        (other, _) => other.trim_start_matches("AX").to_lowercase(),
    }
}

/// Programs put invisible direction marks in dates and paths.
fn plain(text: &str) -> String {
    text.chars()
        .filter(|character| !matches!(character, '\u{200e}' | '\u{200f}' | '\u{202a}'..='\u{202e}' | '\u{2066}'..='\u{2069}'))
        .collect::<String>()
        .trim()
        .to_string()
}
