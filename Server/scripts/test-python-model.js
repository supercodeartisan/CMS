import path from "path";
import { fileURLToPath } from "url";
import { PythonShell } from "python-shell";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const serverRoot = path.resolve(__dirname, "..");
const scriptPath = path.join(serverRoot, "model.py");

const options = {
  mode: "text",
  pythonPath: process.env.PYTHON_PATH || "python3",
  args: ["--mode", "enc", "--id", "LOCAL_TEST_MACHINE"],
};

PythonShell.run(scriptPath, options)
  .then((results) => {
    console.log("Python script executed successfully.");
    console.log("Output lines:");
    for (const line of results ?? []) {
      console.log(line);
    }
  })
  .catch((err) => {
    console.error("Python execution failed.");
    console.error(err.message);
    process.exit(1);
  });
