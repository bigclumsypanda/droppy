//! Read in one call (a cache request over the whole subtree). A control is used its own way (value set, toggled,
//! expanded, selected) where it has one, else clicked.

use uiautomation::patterns::{
    UIExpandCollapsePattern, UIInvokePattern, UIScrollItemPattern, UISelectionItemPattern,
    UITogglePattern, UIValuePattern,
};
use uiautomation::types::{ControlType, Handle, TreeScope, UIProperty};
use uiautomation::{UIAutomation, UIElement};
use windows::Win32::Foundation::HWND;

use crate::desktop::{Acted, Action, Bounds, Control, ControlKind};

/// A huge tree (a browser page) is cut, not waited for.
const MAX_VISITED: usize = 6000;
const MAX_DEPTH: usize = 48;
/// The desktop's icons belong to the shell's program, as File Explorer and the taskbar do.
const DESKTOP_CLASSES: [&str; 2] = ["Progman", "WorkerW"];

const PROPERTIES: [UIProperty; 9] = [
    UIProperty::Name,
    UIProperty::ControlType,
    UIProperty::BoundingRectangle,
    UIProperty::IsOffscreen,
    UIProperty::IsEnabled,
    UIProperty::HasKeyboardFocus,
    UIProperty::ValueValue,
    UIProperty::ToggleToggleState,
    UIProperty::ExpandCollapseExpandCollapseState,
];

pub struct Tree {
    automation: Result<UIAutomation, String>,
    kept: Vec<UIElement>,
    visited: usize,
}

impl Tree {
    pub fn new() -> Self {
        Tree {
            automation: UIAutomation::new()
                .map_err(|error| format!("UI Automation is not available: {error}")),
            kept: Vec::new(),
            visited: 0,
        }
    }

    pub fn controls(&mut self, window: HWND, frame: Bounds) -> Result<Vec<Control>, String> {
        let automation = self.automation.as_ref().map_err(Clone::clone)?;
        let element = automation
            .element_from_handle(Handle::from(window))
            .map_err(|error| error.to_string())?;
        let request = automation
            .create_cache_request()
            .map_err(|error| error.to_string())?;

        for property in PROPERTIES {
            request
                .add_property(property)
                .map_err(|error| error.to_string())?;
        }

        request
            .set_tree_scope(TreeScope::Subtree)
            .map_err(|error| error.to_string())?;
        let root = element
            .build_updated_cache(&request)
            .map_err(|error| error.to_string())?;

        let process = element.get_process_id().unwrap_or(0);
        let popups = self.popups(window, process);

        self.kept.clear();
        self.visited = 0;
        let mut controls = Vec::new();

        // Menus, popups and dialogs the program has open are windows of their own, on top of it: read first.
        for popup in popups {
            let Ok(cached) = popup.build_updated_cache(&request) else {
                continue;
            };
            let Some(bounds) = cached
                .get_cached_bounding_rectangle()
                .ok()
                .map(|rect| Bounds {
                    x: rect.get_left(),
                    y: rect.get_top(),
                    width: rect.get_right() - rect.get_left(),
                    height: rect.get_bottom() - rect.get_top(),
                })
            else {
                continue;
            };

            controls.push(Control {
                index: usize::MAX,
                kind: ControlKind::Heading,
                role: "open popup".into(),
                name: plain(&cached.get_cached_name().unwrap_or_default()),
                value: None,
                states: Vec::new(),
                bounds,
            });
            self.walk(&cached, 0, &bounds, &mut controls);
        }

        self.walk(&root, 0, &frame, &mut controls);

        Ok(controls)
    }

    fn popups(&self, window: HWND, process: u32) -> Vec<UIElement> {
        let Ok(automation) = self.automation.as_ref() else {
            return Vec::new();
        };
        let Ok(request) = automation.create_cache_request() else {
            return Vec::new();
        };

        for property in [
            UIProperty::ProcessId,
            UIProperty::BoundingRectangle,
            UIProperty::IsOffscreen,
            UIProperty::NativeWindowHandle,
            UIProperty::ClassName,
        ] {
            let _ = request.add_property(property);
        }

        let _ = request.set_tree_scope(TreeScope::Children);
        let Ok(root) = automation
            .get_root_element()
            .and_then(|root| root.build_updated_cache(&request))
        else {
            return Vec::new();
        };
        let main: isize = Handle::from(window).into();

        root.get_cached_children()
            .unwrap_or_default()
            .into_iter()
            .filter(|child| {
                let handle: isize = child
                    .get_cached_native_window_handle()
                    .map(Into::into)
                    .unwrap_or(0);
                let shown = child.get_cached_bounding_rectangle().is_ok_and(|rect| {
                    rect.get_right() > rect.get_left() && rect.get_bottom() > rect.get_top()
                });

                process != 0
                    && child
                        .get_cached_process_id()
                        .ok()
                        .and_then(|id| u32::try_from(id).ok())
                        == Some(process)
                    && handle != main
                    && shown
                    && !child.is_cached_offscreen().unwrap_or(true)
                    && !shell_part(&child.get_cached_classname().unwrap_or_default())
            })
            .collect()
    }

    fn walk(
        &mut self,
        element: &UIElement,
        depth: usize,
        frame: &Bounds,
        controls: &mut Vec<Control>,
    ) {
        if depth > MAX_DEPTH {
            return;
        }

        for child in element.get_cached_children().unwrap_or_default() {
            self.visited += 1;

            if self.visited > MAX_VISITED {
                return;
            }

            let control_type = child.get_cached_control_type().ok();

            // A scroll bar's arrows and pages say nothing the window's own scrolling does not.
            if control_type == Some(ControlType::ScrollBar) {
                continue;
            }

            let row = matches!(
                control_type,
                Some(ControlType::ListItem | ControlType::DataItem)
            );

            if let Some(mut control) = self.describe(&child, frame) {
                if row {
                    control.value = row_value(&child, &control.name).or(control.value);
                }

                controls.push(control);
            }

            if !row {
                self.walk(&child, depth + 1, frame, controls);
            }
        }
    }

    fn describe(&mut self, element: &UIElement, frame: &Bounds) -> Option<Control> {
        let bounds = element
            .get_cached_bounding_rectangle()
            .ok()
            .map(|rect| Bounds {
                x: rect.get_left(),
                y: rect.get_top(),
                width: rect.get_right() - rect.get_left(),
                height: rect.get_bottom() - rect.get_top(),
            })?;

        if bounds.is_empty()
            || !bounds.intersects(frame)
            || element.is_cached_offscreen().unwrap_or(false)
        {
            return None;
        }

        let control_type = element.get_cached_control_type().ok()?;
        let name = plain(&element.get_cached_name().unwrap_or_default());
        let kind = kind(control_type, !name.is_empty())?;
        let mut states = Vec::new();

        if element.has_cached_keyboard_focus().unwrap_or(false) {
            states.push("focused");
        }

        if !element.is_cached_enabled().unwrap_or(true) {
            states.push("disabled");
        }

        if control_type == ControlType::CheckBox || control_type == ControlType::RadioButton {
            match number(element, UIProperty::ToggleToggleState) {
                Some(1) => states.push("on"),
                Some(0) => states.push("off"),
                _ => {}
            }
        }

        match number(element, UIProperty::ExpandCollapseExpandCollapseState) {
            Some(0) => states.push("collapsed"),
            Some(1) => states.push("expanded"),
            _ => {}
        }

        let value = element
            .get_cached_property_value(UIProperty::ValueValue)
            .ok()
            .and_then(|value| value.get_string().ok())
            .map(|value| plain(&value))
            .filter(|value| !value.is_empty());

        self.kept.push(element.clone());

        Some(Control {
            index: self.kept.len() - 1,
            kind,
            role: role(control_type),
            name,
            value,
            states,
            bounds,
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
        let failed = |error: uiautomation::Error| error.to_string();

        let done = match action {
            Action::Focus => element.set_focus().map(|()| "focused").map_err(failed)?,
            Action::Set => match element.get_pattern::<UIValuePattern>() {
                Ok(pattern) => pattern
                    .set_value(text.unwrap_or(""))
                    .map(|()| "value set")
                    .map_err(failed)?,
                Err(_) => return self.point(&element),
            },
            Action::Toggle => match element.get_pattern::<UITogglePattern>() {
                Ok(pattern) => pattern.toggle().map(|()| "toggled").map_err(failed)?,
                Err(_) => return self.point(&element),
            },
            Action::Expand | Action::Collapse => {
                match element.get_pattern::<UIExpandCollapsePattern>() {
                    Ok(pattern) if action == Action::Expand => {
                        pattern.expand().map(|()| "expanded").map_err(failed)?
                    }
                    Ok(pattern) => pattern.collapse().map(|()| "collapsed").map_err(failed)?,
                    Err(_) => return self.point(&element),
                }
            }
            Action::Select => match element.get_pattern::<UISelectionItemPattern>() {
                Ok(pattern) => pattern.select().map(|()| "selected").map_err(failed)?,
                Err(_) => return self.point(&element),
            },
            _ => return self.point(&element),
        };

        Ok(Acted::Done(done.to_string()))
    }

    /// Scrolled into view first, at its middle as it is now; invoked when it has no place.
    fn point(&self, element: &UIElement) -> Result<Acted, String> {
        if element.is_offscreen().unwrap_or(false) {
            if let Ok(pattern) = element.get_pattern::<UIScrollItemPattern>() {
                let _ = pattern.scroll_into_view();
            }
        }

        let rect = element
            .get_bounding_rectangle()
            .map_err(|error| error.to_string())?;
        let bounds = Bounds {
            x: rect.get_left(),
            y: rect.get_top(),
            width: rect.get_right() - rect.get_left(),
            height: rect.get_bottom() - rect.get_top(),
        };

        if bounds.is_empty() {
            let pattern = element
                .get_pattern::<UIInvokePattern>()
                .map_err(|_| "it is not on the screen and cannot be pressed".to_string())?;
            pattern.invoke().map_err(|error| error.to_string())?;

            return Ok(Acted::Done("invoked".into()));
        }

        Ok(Acted::ClickAt(bounds.center()))
    }
}

/// Never a popup of another shell window (a File Explorer window's look, or the taskbar's, would read the desktop's
/// icons as an open popup).
fn shell_part(class: &str) -> bool {
    DESKTOP_CLASSES.contains(&class) || super::list::TASKBAR_CLASSES.contains(&class)
}

fn kind(control_type: ControlType, named: bool) -> Option<ControlKind> {
    use ControlType::*;

    match control_type {
        Button | CheckBox | ComboBox | Edit | Hyperlink | ListItem | MenuItem | RadioButton
        | Slider | Spinner | SplitButton | TabItem | TreeItem | DataItem | HeaderItem
        | Document => Some(ControlKind::Interactive),
        Text if named => Some(ControlKind::Label),
        Window | ToolBar | MenuBar | Menu | Group | Tab | List | Tree | DataGrid | Table
        | StatusBar
            if named =>
        {
            Some(ControlKind::Heading)
        }
        _ => None,
    }
}

fn role(control_type: ControlType) -> String {
    use ControlType::*;

    match control_type {
        CheckBox => "checkbox".into(),
        ComboBox => "combo box".into(),
        Edit => "field".into(),
        Hyperlink => "link".into(),
        ListItem => "list item".into(),
        MenuItem => "menu item".into(),
        RadioButton => "radio".into(),
        SplitButton => "split button".into(),
        TabItem => "tab".into(),
        TreeItem => "tree item".into(),
        DataItem => "cell".into(),
        HeaderItem => "column".into(),
        MenuBar => "menu bar".into(),
        ToolBar => "toolbar".into(),
        StatusBar => "status bar".into(),
        DataGrid => "grid".into(),
        other => format!("{other:?}").to_lowercase(),
    }
}

/// "WAV File · 197 KB", its name left out.
fn row_value(row: &UIElement, name: &str) -> Option<String> {
    let mut parts: Vec<String> = Vec::new();

    for cell in row.get_cached_children().unwrap_or_default() {
        let value = cell
            .get_cached_property_value(UIProperty::ValueValue)
            .ok()
            .and_then(|value| value.get_string().ok())
            .filter(|value| !value.trim().is_empty())
            .or_else(|| cell.get_cached_name().ok())
            .map(|value| plain(&value));

        if let Some(value) =
            value.filter(|value| !value.is_empty() && value != name && !parts.contains(value))
        {
            parts.push(value);
        }
    }

    (!parts.is_empty()).then(|| parts.join(" · "))
}

/// Windows puts invisible direction marks in dates and paths.
fn plain(text: &str) -> String {
    text.chars()
        .filter(|character| !matches!(character, '\u{200e}' | '\u{200f}' | '\u{202a}'..='\u{202e}' | '\u{2066}'..='\u{2069}'))
        .collect::<String>()
        .trim()
        .to_string()
}

fn number(element: &UIElement, property: UIProperty) -> Option<i32> {
    element
        .get_cached_property_value(property)
        .ok()
        .and_then(|value| TryInto::<i32>::try_into(value).ok())
}
