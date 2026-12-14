import { productionErrors } from '../lib/production-config.mjs';
const errors = productionErrors({ ...process.env, NODE_ENV: 'production' });
if (errors.length) { console.log('仍需填写或调整：\n' + errors.map(v => '- ' + v).join('\n')); process.exitCode = 1; }
else console.log('生产配置静态检查通过。域名解析、证书、SMTP 送达、备份任务和异地访问仍需实际验证。');
