import { createInterface, emitKeypressEvents } from "readline";
import * as fs from "fs";
import { spawnSync } from "child_process";

const builtIn = ["exit", "echo", "type", "pwd", "cd"];

function getExecutablesFromPath(): string[] {
  const path = process.env.PATH || "";
  const listOfDirs = path.split(":");
  const listOfExecutables: string[] = [];

  for (const dir of listOfDirs) {
    try {
      const files = fs.readdirSync(dir);

      for (const file of files) {
        try {
          const fullPath = `${dir}/${file}`;

          fs.accessSync(fullPath, fs.constants.X_OK);
          listOfExecutables.push(file);
        } catch (error) {}
      }
    } catch (error) {}
  }

  return listOfExecutables;
}

emitKeypressEvents(process.stdin);
try {
  process.stdin.setRawMode(true);
} catch (error) {}

let currentLine = "";

function showPrompt() {
  process.stdout.write("$ ");
}

process.stdin.on("keypress", (char, key) => {
  if (key.name === "tab") {
    const completions = [...builtIn, ...getExecutablesFromPath()];
    const hits = completions.filter((c) => c.startsWith(currentLine));

    if (hits.length === 1) {
      const completed = hits[0] + " ";
      process.stdout.write("\r$ " + completed);
      currentLine = completed;
    } else if (hits.length === 0) {
      process.stdout.write("\x07");
    } else {
      // multiple matches - print them and redisplay prompt
      process.stdout.write("\n" + hits.join("  ") + "\n");
      showPrompt();
      process.stdout.write(currentLine);
    }
  } else if (key.name === "return") {
    process.stdout.write("\n");
    const input = currentLine.trim();
    currentLine = "";
    handleCommand(input);
  } else if (key.name === "backspace") {
    if (currentLine.length > 0) {
      currentLine = currentLine.slice(0, -1);
      process.stdout.write("\b \b");
    }
  } else if (key.ctrl && key.name === "c") {
    process.stdout.write("\n");
    process.exit(0);
  } else if (char) {
    currentLine += char;
    process.stdout.write(char);
  }
});

function handleCommand(input: string) {
  if (!input) {
    showPrompt();
    return;
  }

  const [command, ...rawArgs] = tokenize(input);
  const { args, outputFile, redirectType, outputAppend } = parseRedirection(rawArgs);

  if (command === "exit") {
    process.exit(0);
  } else if (command === "echo") {
    const output = args.join(" ");
    if (outputFile && redirectType === "stdout") {
      fs.writeFileSync(outputFile, output + "\n", { flag: outputAppend ? "a" : "w" });
    } else if (outputFile && redirectType === "stderror") {
      fs.writeFileSync(outputFile, "", { flag: outputAppend ? "a" : "w" });
      process.stdout.write(output + "\n");
    } else {
      process.stdout.write(output + "\n");
    }
  } else if (command === "type") {
    checkType(args);
  } else if (command === "pwd") {
    const output = process.cwd();
    if (outputFile && redirectType === "stdout") {
      fs.writeFileSync(outputFile, output + "\n", { flag: outputAppend ? "a" : "w" });
    } else if (outputFile && redirectType === "stderror") {
      fs.writeFileSync(outputFile, "", { flag: outputAppend ? "a" : "w" });
      process.stdout.write(output + "\n");
    } else {
      process.stdout.write(output + "\n");
    }
  } else if (command === "cd") {
    changeDirectory(args[0]);
  } else {
    try {
      const stdoutFd =
        redirectType === "stdout" && outputFile ? fs.openSync(outputFile, outputAppend ? "a" : "w") : null;
      const stderrorFd =
        redirectType === "stderror" && outputFile ? fs.openSync(outputFile, outputAppend ? "a" : "w") : null;

      const result = spawnSync(command, args, {
        stdio: [
          "inherit",
          stdoutFd !== null ? stdoutFd : "inherit",
          stderrorFd !== null ? stderrorFd : "inherit",
        ],
      });

      if (stdoutFd) fs.closeSync(stdoutFd);
      if (stderrorFd) fs.closeSync(stderrorFd);

      if (result.error) {
        process.stdout.write(`${command}: command not found\n`);
      }
    } catch {
      process.stdout.write(`${command}: command not found\n`);
    }
  }

  showPrompt();
}

showPrompt();

// const rl = createInterface({
//   input: process.stdin,
//   output: process.stdout,
//   prompt: "$ ",
//   completer: (line: string) => {
//     const executablesFromPath = getExecutablesFromPath();

//     const completion = [...builtIn, ...executablesFromPath];
//     const hits = completion.filter((co) => co.startsWith(line));

//     if (hits.length === 0) {
//       process.stdout.write("\x07");
//       return [[], line];
//     }
//     /**
//      *  The below if statement FIXED THE ERROR FOR:
//      * [tester::#QP2] Pressed "<TAB>" (expecting autocomplete to "echo" followed by a space)
//      * [your-program] $ echo
//      * [tester::#QP2] ^ Line does not match expected value.
//      * [tester::#QP2] Expected: "$ echo "
//      * [tester::#QP2] Received: "$ echo" (no trailing space)
//      */
//     if (hits.length === 1) {
//       return [[hits[0] + " "], line];
//     }
//     return [hits, line];
//   },
// });

// process.on("exit", () => rl.close());
// process.on("SIGINT", () => {
//   rl.close();
//   process.exit(0);
// });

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

function parseRedirection(args: string[]): {
  args: string[];
  outputFile: string | null;
  redirectType: "stdout" | "stderror";
  outputAppend: boolean;
} {
  const cleanArgs: string[] = [];
  let outputFile: string | null = null;
  let redirectType: "stdout" | "stderror" = "stdout";
  let outputAppend = false;

  for (let i = 0; i < args.length; i++) {
    const token = args[i];
    if (token === ">" || token === "1>") {
      outputFile = args[i + 1];
      i++;
    } else if (token === ">>" || token === "1>>") {
      outputAppend = true;
      outputFile = args[i + 1];
      i++;
    } else if (token === "2>") {
      outputFile = args[i + 1];
      i++;
      redirectType = "stderror";
    } else if (token === "2>>") {
      outputAppend = true;
      outputFile = args[i + 1];
      i++;
      redirectType = "stderror";
    } else {
      cleanArgs.push(token);
    }
  }
  return { args: cleanArgs, outputFile, redirectType, outputAppend };
}

function tokenize(input: string): string[] {
  const args: string[] = [];
  let current = "";
  let i = 0;

  while (i < input.length) {
    const char = input[i];

    if (char === "'") {
      i++;

      while (i < input.length && input[i] !== "'") {
        current += input[i];
        i++;
      }

      i++;
    } else if (char === '"') {
      i++;

      while (i < input.length && input[i] !== '"') {
        if (input[i] === "\\" && i + 1 < input.length) {
          const next = input[i + 1];
          if (next === '"' || next === "\\" || next === "$") {
            current += next;
            i += 2;
            continue;
          }
        }

        current += input[i];
        i++;
      }
      i++;
    } else if (char === "\\") {
      if (i + 1 < input.length) {
        current += input[i + 1];
        i += 2;
      } else {
        i++;
      }
    } else if (char === " ") {
      if (current.length > 0) {
        args.push(current);
        current = "";
      }

      i++;
    } else {
      current += char;
      i++;
    }
  }

  if (current.length > 0) {
    args.push(current);
  }

  return args;
}

// rl.on("line", (input) => {
//   const [command, ...rawArgs] = tokenize(input.trim());
//   const { args, outputFile, redirectType, outputAppend } = parseRedirection(rawArgs);
//   if (command === "exit") {
//     rl.close();
//     return;
//   } else if (command === "echo") {
//     const output = args.join(" ");

//     if (outputFile && redirectType === "stdout") {
//       fs.writeFileSync(outputFile, output + "\n", { flag: outputAppend ? "a" : "w" });
//     } else if (outputFile && redirectType === "stderror") {
//       fs.writeFileSync(outputFile, "", { flag: outputAppend ? "a" : "w" });
//       console.log(output);
//     } else {
//       console.log(output);
//     }
//   } else if (command === "type") {
//     checkType(args);
//   } else if (command === "pwd") {
//     const output = process.cwd();
//     if (outputFile && redirectType === "stdout") {
//       fs.writeFileSync(outputFile, output + "\n", { flag: outputAppend ? "a" : "w" });
//     } else if (outputFile && redirectType === "stderror") {
//       fs.writeFileSync(outputFile, "", { flag: outputAppend ? "a" : "w" });
//       console.log(output);
//     } else {
//       console.log(output);
//     }
//   } else if (command === "cd") {
//     changeDirectory(args[0]);
//   } else {
//     try {
//       const stdoutFd =
//         redirectType === "stdout" && outputFile ? fs.openSync(outputFile, outputAppend ? "a" : "w") : null;
//       const stderrorFd =
//         redirectType === "stderror" && outputFile ? fs.openSync(outputFile, outputAppend ? "a" : "w") : null;

//       const result = spawnSync(command, args, {
//         stdio: [
//           "inherit",
//           stdoutFd !== null ? stdoutFd : "inherit",
//           stderrorFd !== null ? stderrorFd : "inherit",
//         ],
//       });

//       if (stdoutFd) fs.closeSync(stdoutFd);
//       if (stderrorFd) fs.closeSync(stderrorFd);

//       if (result.error) {
//         console.log(`${command}: command not found`);
//       }
//     } catch (error) {
//       console.log(`${command}: command not found`);
//     }
//   }
//   rl.prompt();
// });

// rl.prompt();
