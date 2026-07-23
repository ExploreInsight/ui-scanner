# Layout and Structure Rules

Replace defaults with layout-focused checks.

## layout

### nav-display-mode
selector: nav
property: display
expected: ^(flex|block|grid|inline-block)$
severity: warning
description: Navigation should use a layout display value

### main-min-height
selector: main
property: min-height
expected: ^[1-9]\d*px$
severity: info
description: Main content should declare a min-height in px

### footer-padding
selector: footer
property: padding
expected: ^[1-9]\d*px$
severity: info
description: Footer should have padding on all sides

### list-item-spacing
selector: li
property: margin-bottom
expected: ^[1-9]\d*px$
severity: info
description: List items should have vertical spacing between them

### table-cell-padding
selector: td, th
property: padding
expected: ^[1-9]\d*px$
severity: info
description: Table cells should have padding

### code-block-scroll
selector: pre
property: overflow-x
expected: ^(auto|scroll)$
severity: warning
description: Pre-formatted code blocks should scroll horizontally on overflow

### hr-display
selector: hr
property: display
expected: ^(block|flex|grid)$
severity: info
description: hr elements should not be hidden via display:none

### form-element-display
selector: form
property: display
expected: ^(block|flex|grid)$
severity: info
description: Forms should be displayed as block/flex/grid (not inline)
