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

rl.on("line", (input) => {
  const [command, ...arg] = input.trim().split(" ");
  if (command === "exit") {
    rl.close();
    return;
  } else if (command === "echo") {
    console.log(arg.join(" "));
  } else if (command === "type") {
    const builtInExists = builtIn.includes(arg[0]);

    if (builtInExists) {
      console.log(`${arg} is a shell builtin`);
    } else {
      console.log(`${arg}: not found`);
    }
  } else {
    console.log(`${command}: command not found`);
  }
  rl.prompt();
});

rl.prompt();
