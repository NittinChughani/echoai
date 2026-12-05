# ECHO Motion

A single native CSS/Web Animations layer, tuned for a focused chat interface. A finite orbital welcome animation illustrates anticipation, squash/stretch, staging, curved movement, follow-through and easing. Buttons, model selection and secondary icons have short responsive accents; dialogs, file controls and mobile navigation have unobtrusive entrances.

The optional EchoMotion hook sees existing message objects at render boundaries. Weak keys distinguish a new turn, first streamed content, retry status and final response actions. No per-token animation, animated fabricated text, delayed sending, fake status, or full history replay. Existing response errors and stop handling are retained. File workspace remains minimized by default; expanding does not change selected excerpts. The hook never modifies input, storage, request payloads, backend URLs or actual messages. Only a presentation state map is retained. Reduced-motion and print disable decoration; visibility changes cancel native effects and pause the loading dots. The only continuous effect is the existing real pending-response indicator.

Tests cover existing file-engine behavior, motion hook state, local browser interactions, mocked AI streaming/errors/abort, file text ingestion, workspace expansion, theme persistence, mobile sidebar and reduced motion. Mock tests do not consume third-party model quotas or verify live provider availability.

The custom model picker includes keyboard navigation, animated entry and selected-state feedback. Connection recovery uses a subtle status animation. No animation delays AI requests.

Studio adds quick confirmation bounce, active-tab underline, reveal mask for rendered visuals, sidebar entry and button hover/press micro-interactions. All remain presentation-only with reduced-motion support; the landing page animation is unchanged. The saved motion vocabulary is not a requirement to animate every control.

Additional Studio interactions include a short confirmation pulse for selected research sources, reveal transitions on scene suggestions and restrained timeline hover feedback. Motion respects reduced-motion settings. Existing welcome animation remains unchanged.

The Studio layer includes purpose-specific button rollover/arrow-shift, expanding chevron and attachment-icon transitions, reveal accents, active tabs, bounce, and real clipboard-success confirmation pulses. The saved Liquid Arrow, Pixel Dissolve, Fast Forward, Side Swap, View Finder and Dock concepts are not all implemented as distinct animations; existing controls retain stable target sizes. Reduced motion and print remain supported.

Studio uses distinct short visual accents for fast-forward, liquid arrow, bouncy, pixel dissolve, arrow reveal, side swap, arrow shift, rollover and view finder, plus dock-like tab hover. These are lightweight CSS interpretations rather than exact reproductions of external animation designs. Targets stay stable and reduced-motion users receive no additional motion. Welcome screen remains unchanged.
