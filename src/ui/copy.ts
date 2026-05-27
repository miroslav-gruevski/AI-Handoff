/**
 * Every user-visible string lives here so we can lint and snapshot-test the microcopy.
 * Rules: no em dashes, no filler ("seamless", "leverage", "ensure"), short and direct.
 */

export const copy = {
  header: {
    noFile: 'Open a Figma file'
  },

  scope: {
    screen: 'Screen',
    document: 'Document'
  },

  scopeHelp: {
    screenWithPack:
      'SCREEN.md and a visual pack ZIP from your current selection.',
    screenWithThumb:
      'SCREEN.md with an overview image from your current selection.',
    screenWithPackSections:
      'SCREEN.md and section images in a visual pack ZIP.',
    screenTokensOnly: 'SCREEN.md from your current selection. Structure and tokens only.',
    document: 'DESIGN.md from every page in the file.'
  },

  thumbnail: {
    label: 'Overview image',
    hint: 'Height-capped preview inside SCREEN.md.'
  },

  sections: {
    label: 'Section previews',
    hint: 'Top-level blocks exported into the visual pack.'
  },

  dedupe: {
    label: 'Merge duplicate colors',
    hint: 'One entry per hex. References use a single token name.'
  },

  primary: {
    screenIdle: 'Generate SCREEN.md',
    screenEmpty: 'Select a frame first',
    documentIdle: 'Generate DESIGN.md',
    documentRunning: 'Cancel',
    tryAgain: 'Try again'
  },

  running: {
    overall: 'Building spec',
    readingTokens: 'Reading design tokens',
    walkingNodes: 'Reading selection',
    walkingPages: 'Walking pages',
    resolvingComponents: 'Resolving components',
    renderingThumbnail: 'Rendering overview image',
    exportingSections: 'Exporting section previews',
    sectionsDetail: (current: number, total: number) => `${current} / ${total} sections`,
    buildingMarkdown: 'Building markdown',
    almostDone: 'Wrapping up',
    nodesDetail: (current: number, total: number) => `${current} / ${total} nodes`,
    pagesDetail: (current: number, total: number) => `${current} / ${total} pages`,
    componentsDetail: (current: number, total: number) => `${current} / ${total} components`
  },

  steps: {
    loadPages: 'Load pages',
    walk: 'Read selection',
    resolve: 'Resolve components',
    thumbnail: 'Overview image',
    sections: 'Section previews',
    build: 'Build markdown'
  },

  empty: {
    headline: 'Select a frame',
    body: 'Pick a frame, component, or section. Or use Document for file-wide tokens.'
  },

  wizard: {
    setup: 'Setup',
    generate: 'Generate',
    export: 'Export'
  },

  setup: {
    scopeLabel: 'Export scope',
    selectionLabel: 'Selection',
    documentLabel: 'Document',
    outputLabel: 'Output',
    documentReadyTitle: 'Whole file',
    documentReadyBody: 'Every page. Tokens only, no screenshots.',
    optionsTitle: 'Options',
    output: {
      design: 'Tokens for every page. No screenshots.',
      screenFull: 'Markdown, overview image, and section images in a ZIP.',
      screenThumbOnly: 'Markdown with an overview image.',
      screenSectionsOnly: 'Markdown plus section images in a ZIP.',
      screenTokensOnly: 'Structure and tokens for the selected screen.'
    }
  },

  selection: {
    nodeOne: '1 node selected',
    nodeMany: (count: number) => `${count} nodes selected`
  },

  generate: {
    headline: 'Building spec',
    reassurance: 'Usually finishes in a few seconds.'
  },

  export: {
    detailsTitle: 'Details',
    copyScreen: 'Copy SCREEN.md',
    copyDesign: 'Copy DESIGN.md',
    downloadPack: 'Download visual pack',
    downloadHint: 'ZIP saves to Downloads. See README.md in the pack for setup.',
    noVisuals: 'Document mode has no image exports.',
    packStripped:
      'Images were too large to send to the panel. Markdown still copies; turn off section previews for a ZIP.'
  },

  done: {
    headline: 'Ready to export',
    subhead: 'Copy markdown or download the image pack.',
    scopeDocument: 'Document',
    scopeScreen: 'Selection',
    regenerate: 'Generate again',
    startOver: 'Start over'
  },

  error: {
    headline: 'Could not generate',
    hint: 'Check your selection or file, then try again.',
    detailsToggle: 'Technical details',
    retry: 'Try again'
  },

  toast: {
    copied: 'Copied to clipboard',
    cancelled: 'Generation cancelled',
    saved: 'Settings saved',
    packDownloaded: 'Saved to Downloads.'
  },

  selectionLive: {
    updated: (summary: string) => `Selection: ${summary}`
  },

  chips: {
    colors: (n: number) => `${n} colors`,
    typography: (n: number) => `${n} text styles`,
    components: (n: number) => `${n} components`,
    annotations: (n: number) => `${n} notes`,
    thumbnail: 'overview',
    sections: (n: number) => `${n} section previews`
  },

  banner: {
    warningsTitle: (n: number) => `${n} note${n === 1 ? '' : 's'}`,
    warningsToggle: 'View notes',
    warningsHide: 'Hide notes'
  },

  preview: {
    lines: (n: number) => `${n} lines`,
    collapse: 'Collapse preview',
    expand: (n: number) => `Show all (${n} lines)`,
    collapseShort: 'Hide'
  }
} as const

export type Copy = typeof copy
