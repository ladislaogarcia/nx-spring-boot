import baseConfig from "../../eslint.config.mjs";

export default [
    ...baseConfig,
    {
        files: [
            "**/*.json"
        ],
        rules: {
            "@nx/dependency-checks": [
                "error",
                {
                    ignoredFiles: [
                        "{projectRoot}/eslint.config.{js,cjs,mjs,ts,cts,mts}"
                    ],
                    // Bundled @libs/zip extractor code imports adm-zip dynamically
                    // (import("adm-zip")) in the published bundle, which the project
                    // graph cannot see; it is a real runtime dependency.
                    ignoredDependencies: [
                        "adm-zip"
                    ]
                }
            ]
        },
        languageOptions: {
            parser: await import("jsonc-eslint-parser")
        }
    },
    {
        files: [
      "**/package.json",
      "**/generators.json"
    ],
        rules: {
            "@nx/nx-plugin-checks": "error"
        },
        languageOptions: {
      "parser": (await import('jsonc-eslint-parser'))
    }
    }
];
