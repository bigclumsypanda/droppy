; Droppy's installer look, hooked into Tauri's NSIS template (bundle > windows > nsis > installerHooks).
; The template includes this file before it inserts any page, so the Modern UI settings below
; reach the welcome, finish and header of every page. The pictures are drawn by `art.py` on
; Modern UI's own white page: its colors are left alone here (no MUI_BGCOLOR, no MUI_TEXTCOLOR),
; so the art and the page read as one light surface and the system's controls keep their look.

!define MUI_HEADERIMAGE_RIGHT

!define MUI_WELCOMEPAGE_TITLE "Hi! I'm Droppy."
!define MUI_WELCOMEPAGE_TEXT "I'm a small companion who listens, talks back and lends a hand on your computer.$\r$\n$\r$\nI'll settle into your own user folder, no administrator rights needed. If a copy of me is already running, I'll ask it to step aside.$\r$\n$\r$\nClick Next to let me in."

!define MUI_FINISHPAGE_TITLE "Droppy has landed."
!define MUI_FINISHPAGE_TEXT "I'm installed and ready to listen.$\r$\n$\r$\nChoose an AI provider in my settings, and we can start talking."
!define MUI_FINISHPAGE_RUN_TEXT "Wake Droppy up now"

!define MUI_ABORTWARNING
!define MUI_ABORTWARNING_TEXT "Stop here and leave Droppy outside?"

!define MUI_UNCONFIRMPAGE_TEXT_TOP "Droppy will pack up and leave this computer."
