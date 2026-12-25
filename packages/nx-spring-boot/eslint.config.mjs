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
                        "adm-zip",
                        // Referenced by executor name string in generated targets
                        // (@nx/maven:maven, @nx/gradle:gradle) rather than imported,
                        // so the project graph cannot see the usage.
                        "@nx/maven",
                        "@nx/gradle",
                        // Test-only transformer declared in devDependencies;
                        // dependency-checks validates the dependencies block only.
                        "ts-jest"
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
