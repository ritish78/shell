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

rl.on("line", (command) => {
  if (command.toLowerCase().trim() === "exit") {
    rl.close();
    return;
  } else if (command.startsWith("echo ")) {
    console.log(command.slice(5));
  } else {
    console.log(`${command}: command not found`);
  }
  rl.prompt();
});

rl.prompt();
