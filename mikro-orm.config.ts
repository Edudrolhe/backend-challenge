import 'reflect-metadata';
import { loadEnv } from './src/shared/infra/config/env.schema';
import { mikroOrmConfig } from './src/infra/database/mikro-orm.config';

const env = loadEnv();
Object.assign(process.env, env);

export default mikroOrmConfig;