import chalk from 'chalk';

export class Logger {
  static info(message) {
    console.log(chalk.blue('ℹ'), message);
  }

  static success(message) {
    console.log(chalk.green('✓'), message);
  }

  static error(message) {
    console.log(chalk.red('✗'), message);
  }

  static warn(message) {
    console.log(chalk.yellow('⚠'), message);
  }

  static progress(current, total, url) {
    console.log(chalk.cyan(`[${current}/${total}]`), `Processing: ${url}`);
  }
}
