import { createInterface } from "readline";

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

const builtIn = ["exit", "echo", "type"];

rl.on("line", (command) => {
  if (command.toLowerCase().trim() === "exit") {
    rl.close();
    return;
  } else if (command.startsWith("echo ")) {
    console.log(command.slice(5));
  } else if (command.startsWith("type ")) {
    const builtInExists = builtIn.includes(command.slice(5));

    if (builtInExists) {
      console.log(`${command.slice(5)} is a shell builtin`);
    } else {
      console.log(`${command.slice(5)}: not found`);
    }
  } else {
    console.log(`${command}: command not found`);
  }
  rl.prompt();
});

rl.prompt();
