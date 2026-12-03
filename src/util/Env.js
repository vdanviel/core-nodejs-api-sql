import dotenv from 'dotenv';

dotenv.config();

if (process.env.TEST_MODE === '1') {
  dotenv.config({ path: '.env.test', override: true });
}

class Env {

  static setTestMode(enabled = true) {
    process.env.TEST_MODE = enabled ? '1' : '0';
    if (enabled) {
      dotenv.config({ path: '.env.test', override: true });
    }
  }

  static getTestMode() { return process.env.TEST_MODE === '1'; }
  static getProcessEnv() { return { ...process.env }; }
  static getAppName() { return process.env.APP_NAME || 'Company'; }
  static getCurrentEnvironment() { return process.env.CURRENT_ENVIRONMENT || 'dev'; }
  static getDbName() { return process.env.DB_NAME || ''; }
  static getDbUser() { return process.env.DB_USER || ''; }
  static getDbPassword() { return process.env.DB_PASSWORD || ''; }
  static getDbHost() { return process.env.DB_HOST || '127.0.0.1'; }
  static getDbPort() { return Number(process.env.DB_PORT || 3306); }
  static getDbDialect() { return process.env.DB_DIALECT || 'mysql'; }
  static getJwtSecret() { return process.env.JWT_SECRET; }
  static getMailHost() { return process.env.MAIL_HOST; }
  static getMailPort() { return process.env.MAIL_PORT; }
  static getMailUsername() { return process.env.MAIL_USERNAME; }
  static getMailPassword() { return process.env.MAIL_PASSWORD; }
  static getMailFromAddress() { return process.env.MAIL_FROM_ADDRESS; }
  static getMailFromName() { return process.env.MAIL_FROM_NAME; }
  static getApiPort() { return Number(process.env.API_PORT || 3330); }
  static getSessionSecretPass() { return process.env.SESSION_SECRET_PASS; }
  static getSpaApplicationUrl() { return process.env.SPA_APPLICATION_URL; }
  static getBackendApplicationUrl() { return process.env.BACKEND_APPLICATION_URL; }
  static getRedisHostname() { return process.env.REDIS_HOSTNAME || '127.0.0.1'; }
  static getRedisPort() {
    return Number(process.env.REDIS_PORT || (process.env.TEST_MODE === '1' ? 6380 : 6379));
  }
  static getRedisPassword() { return process.env.REDIS_PASSWORD; }
  static getDebug() { return process.env.DEBUG; }

  static validate() {
    const weakSecrets = [
      ['JWT_SECRET', this.getJwtSecret()],
      ['SESSION_SECRET_PASS', this.getSessionSecretPass()]
    ].filter(([, secret]) => {
      return typeof secret !== 'string' || Buffer.byteLength(secret, 'utf8') < 32;
    }).map(([key]) => key);

    if (weakSecrets.length > 0) {
      throw new Error(
        `Invalid environment configuration: ${weakSecrets.join(', ')} must each contain at least 32 bytes of random data.`
      );
    }

    const port = this.getApiPort();
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
      throw new Error('Invalid environment configuration: API_PORT must be an integer between 1 and 65535.');
    }
  }

}

export default Env;
