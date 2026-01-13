const fs = require("fs");
const p = "src/components/auth/AuthView.tsx";
let s = fs.readFileSync(p, "utf8");
const old = `              aria-selected={mode === "signup"}
              onClick={() => {
                setMode("signup");
                clearError();
                setLocalError(null);
                setSignupNotice(null);
                setFieldErrors({});
              }}
              className=`;
const new_ = `              aria-selected={mode === "signup"}
              onClick={switchToSignup}
              className=`;
if (s.includes('onClick={() => {')) {
  s = s.replace(old, new_);
  fs.writeFileSync(p, s);
  console.log("Replaced");
} else {
  console.log("Pattern not found, trying alternate");
  const alt = s.indexOf("setMode(\"signup\")");
  console.log("Found setMode signup at", alt);
}
