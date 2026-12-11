## Requirements

### Requirement: adm-zip import uses default import
The ZIP extractor SHALL import adm-zip using default import syntax to allow construction with `new AdmZip()`.

#### Scenario: AdmZip can be constructed
- **WHEN** extractAndFlatten() calls `new AdmZip(zipPath)`
- **THEN** no "This expression is not constructable" TypeScript error

#### Scenario: ZIP extraction works correctly
- **WHEN** extractAndFlatten() called with valid ZIP file
- **THEN** returns ExtractedProject with projectRoot and file list