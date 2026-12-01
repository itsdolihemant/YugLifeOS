# YugTools

A collection of free web tools by Yug. Fast, private, and they run in your browser with no sign-up.

Home: https://itsdolihemant.github.io/YugTools/

## Tools

All tools run in your browser. Nothing is uploaded.

1. **Yug Finance Manager 2.0**: https://itsdolihemant.github.io/YugTools/yug-finance-manager/
2. **WorkTime Pro**: https://itsdolihemant.github.io/YugTools/worktime-pro/
3. **RoomLedgerX**: https://itsdolihemant.github.io/YugTools/roomledgerx/
4. **EMI Calculator**: https://itsdolihemant.github.io/YugTools/emi-calculator/
5. **SIP Calculator**: https://itsdolihemant.github.io/YugTools/sip-calculator/
6. **Yug QR Pro**: https://itsdolihemant.github.io/YugTools/qr-pro/
7. **Yug Resume Pro**: https://itsdolihemant.github.io/YugTools/resume-pro/
8. **Compress PDF**: https://itsdolihemant.github.io/YugTools/compress-pdf/
9. **Unlock PDF**: https://itsdolihemant.github.io/YugTools/unlock-pdf/
10. **Merge PDF**: https://itsdolihemant.github.io/YugTools/merge-pdf/
11. **PDF to JPG**: https://itsdolihemant.github.io/YugTools/pdf-to-jpg/
12. **Protect PDF**: https://itsdolihemant.github.io/YugTools/protect-pdf/
13. **Website Growth Tools**: https://itsdolihemant.github.io/YugTools/website-growth-tools/
14. **Battery Health Pro**: https://itsdolihemant.github.io/YugTools/battery-health/
15. **Yug Speed Test**: https://itsdolihemant.github.io/YugTools/speed-test/
16. **Yug EXIF Wiper**: https://itsdolihemant.github.io/YugTools/exif-wiper/
17. **YugImage Pro**: https://itsdolihemant.github.io/YugTools/image-pro/
18. **Yug Text Pro**: https://itsdolihemant.github.io/YugTools/yug-text-pro/
19. **Roman-Devanagari Transliterator**: https://itsdolihemant.github.io/YugTools/roman-devanagari/
20. **Unit Converter**: https://itsdolihemant.github.io/YugTools/unit-converter/
21. **Digital Signature Pad**: https://itsdolihemant.github.io/YugTools/digital-signature/
22. **Age Calculator**: https://itsdolihemant.github.io/YugTools/age-calculator/
23. **Yug Secure Zip**: https://itsdolihemant.github.io/YugTools/secure-zip/
24. **Empty Diary**: https://itsdolihemant.github.io/YugTools/empty-diary/

Also hosted: the [Store page](https://itsdolihemant.github.io/YugTools/toolsStore.html), privacy policies for [Yug Finance Manager](https://itsdolihemant.github.io/YugTools/yug-finance-manager/privacy.html) and [WorkTime Pro](https://itsdolihemant.github.io/YugTools/worktime-pro/privacy.html). JPG to PDF is still coming soon.

Yug Finance Manager source is in [yug-finance-manager](yug-finance-manager/). Every other tool is a single static page under `site/<tool-name>/index.html`.

Keywords: free web tools, finance manager, expense tracker, budget planner, personal finance app, household budget, savings goals, offline web app, overtime tracker, attendance tracker, India, rupee.

## How it is organised

- `site/index.html`: the landing page listing all tools.
- One folder per tool (for example `yug-finance-manager/`), each published at `/YugTools/<tool-name>/`. Static tools live under `site/<tool-name>/` (for example `site/worktime-pro/`).
- Every push to `main` builds the tools and publishes everything to GitHub Pages (see `.github/workflows/deploy.yml`).
