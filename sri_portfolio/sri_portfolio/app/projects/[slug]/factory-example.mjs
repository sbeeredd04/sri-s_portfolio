// An illustrative CLI that initially ignores unknown flags.
// Model the acceptance check in factory_cli/verify_run.py, not a complete run.
const versions = [
  { label: "Original", stdout: "", exit: 0 },
  { label: "Patched", stdout: "1.4.0", exit: 0 },
];
export const checks = [
  { label: "Prints 1.4.0", test: ({ stdout }) => stdout === "1.4.0" },
  { label: "Exits cleanly", test: ({ exit }) => exit === 0 },
];

export function compareVersions(check) {
  const runs = versions.map((version) => ({
    ...version,
    passes: check.test(version),
  }));
  return { runs, proved: !runs[0].passes && runs[1].passes };
}
