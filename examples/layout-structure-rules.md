# Layout and Structure Rules

Replace defaults with layout-focused checks.

## layout

### nav-display-mode
selector: nav
property: display
category: component
expected: ^(flex|block|grid|inline-block)$
severity: warning
description: Navigation should use a layout display value

### main-min-height
selector: main
property: min-height
category: spacing
expected: ^[1-9]\d*px$
severity: info
description: Main content should declare a min-height in px

### footer-padding
selector: footer
property: padding
category: spacing
expected: ^[1-9]\d*px$
severity: info
description: Footer should have padding on all sides

### list-item-spacing
selector: li
property: margin-bottom
category: spacing
expected: ^[1-9]\d*px$
severity: info
description: List items should have vertical spacing between them

### table-cell-padding
selector: td, th
property: padding
category: component
expected: ^[1-9]\d*px$
severity: info
description: Table cells should have padding

### code-block-scroll
selector: pre
property: overflow-x
category: component
expected: ^(auto|scroll)$
severity: warning
description: Pre-formatted code blocks should scroll horizontally on overflow

### hr-display
selector: hr
property: display
category: component
expected: ^(block|flex|grid)$
severity: info
description: hr elements should not be hidden via display:none

### form-element-display
selector: form
property: display
category: component
expected: ^(block|flex|grid)$
severity: info
description: Forms should be displayed as block/flex/grid (not inline)
