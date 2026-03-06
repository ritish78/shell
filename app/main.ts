import { createInterface } from "readline";
import * as fs from "fs";
import { spawnSync } from "child_process";

const rl = createInterface({
  input: process.stdin,
  output: process.stdout,
  prompt: "$ ",
});

process.on("exit", () => rl.close());
process.on("SIGINT", () => {
  rl.close();
  process.exit(0);
});

const builtIn = ["exit", "echo", "type", "pwd", "cd"];

function findInPath(commands: string[]): string | null {
  const path = process.env.PATH || "";
  const dirs = path.split(":");

  for (const dir of dirs) {
    const fullPath = `${dir}/${commands[0]}`;

    try {
      fs.accessSync(fullPath, fs.constants.X_OK);
      return fullPath;
    } catch (error) {}
  }

  return null;
}

function checkType(arg: string[]) {
  const builtInExists = builtIn.includes(arg[0]);

  if (builtInExists) {
    console.log(`${arg[0]} is a shell builtin`);
  } else {
    const foundInPath = findInPath(arg);
    console.log(foundInPath ? `${arg[0]} is ${foundInPath}` : `${arg[0]}: not found`);
  }
}

function changeDirectory(path: string) {
  try {
    const home = process.env.HOME || process.env.USERPROFILE || "";
    const target = path === "~" || !path ? home : path;

    process.chdir(target);
  } catch (error) {
    console.log(`cd: ${path}: No such file or directory`);
  }
}

rl.on("line", (input) => {
  const [command, ...arg] = input.trim().split(" ");
  if (command === "exit") {
    rl.close();
    return;
  } else if (command === "echo") {
    console.log(arg.join(" "));
  } else if (command === "type") {
    checkType(arg);
  } else if (command === "pwd") {
    console.log(process.cwd());
  } else if (command === "cd") {
    changeDirectory(arg[0]);
  } else {
    try {
      const result = spawnSync(command, arg, { stdio: "inherit" });
      if (result.error) {
        console.log(`${command}: command not found`);
      }
    } catch (error) {
      console.log(`${command}: command not found`);
    }
  }
  rl.prompt();
});

rl.prompt();
