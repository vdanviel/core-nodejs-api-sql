import path from "node:path";
import url from 'url';
import { appendFileSync, existsSync, mkdirSync } from "node:fs";
import Env from "./Env.js";

class Utils {

  static getTemplatePath(callerDir) {
    return path.dirname(url.fileURLToPath(callerDir));
  }

  static generateCode(len = 6) {
    const characters = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"];

    let code = "";
    for (let index = 0; index < len; index++) {
        code += characters[Math.floor(Math.random() * 10)];
    }

    return code;

  }

  static isValidDocument(document) {
    if (typeof document !== "string" || !/^[\d./\-\s]+$/.test(document)) {
      return false;
    }

    const digits = document.replace(/\D/g, "");
    if (!/^(?:\d{11}|\d{14})$/.test(digits) || /^(\d)\1+$/.test(digits)) {
      return false;
    }

    const digitsArray = [...digits];

    if (digits.length === 11) {
      const calculateDigit = (values) => {
        const sum = values.reduce((total, digit, index) => {
          return total + Number(digit) * (values.length + 1 - index);
        }, 0);
        const remainder = (sum * 10) % 11;
        return remainder === 10 ? 0 : remainder;
      };

      return calculateDigit(digitsArray.slice(0, 9)) === Number(digits[9])
        && calculateDigit(digitsArray.slice(0, 10)) === Number(digits[10]);
    }

    const calculateDigit = (values, weights) => {
      const sum = values.reduce((total, digit, index) => {
        return total + Number(digit) * weights[index];
      }, 0);
      const remainder = sum % 11;
      return remainder < 2 ? 0 : 11 - remainder;
    };

    const firstDigit = calculateDigit(
      digitsArray.slice(0, 12),
      [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]
    );
    const secondDigit = calculateDigit(
      digitsArray.slice(0, 12).concat(String(firstDigit)),
      [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]
    );

    return firstDigit === Number(digits[12]) && secondDigit === Number(digits[13]);
  }

  static writeToLogFile = (filePath, entry) => {
    try {
        if (typeof filePath !== "string" || !filePath) {
          throw new TypeError("filePath must be a non-empty string");
        }
        if (typeof entry !== "string") {
          throw new TypeError("entry must be a string");
        }

        const directory = path.dirname(filePath);
        if (!existsSync(directory)) {
          mkdirSync(directory, { recursive: true });
        }
        appendFileSync(filePath, entry + "\n", "utf8");
    } catch (err) {
        console.error("[File Log] Falha ao gravar log no arquivo", err);
    }
  };

  static formatDate(date) {
    try {
      const formattedDate = new Date(date + "T00:00:00Z"); // força UTC
      return formattedDate.toLocaleDateString("pt-BR", { timeZone: "UTC" });
    } catch (error) {
      throw new Error("Invalid date format provided to formatDate");
    }
  }

  //libera a data em yyyy-mm-dd hh:ss
  static currentDateTime(timezone){
    const date = new Date();
    // Format: yyyy-MM-dd HH:mm, timezone: Sao Paulo
    const options = { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false };
    const formattedDate = new Intl.DateTimeFormat('pt-BR', options).format(date).replace(',', '');
    
    // Convert to "2024-06-27 15:30"
    const [day, month, year, hour, minute] = formattedDate.match(/\d+/g);
    const timezoneDate = `${year}-${month}-${day} ${hour}:${minute}`;

    return timezoneDate;
  }

  static getCurrentEnroviment(){
    const cEnv = Env.getCurrentEnvironment();

    if (cEnv == "prod") {
      return "prod"
    }else{
      return "dev"
    }

  }

}

export default Utils;