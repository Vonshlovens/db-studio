import { SQL } from 'bun';
import { mkdirSync, readFileSync, existsSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { execFileSync } from 'node:child_process';

const env = process.env;
const database = 'db_studio';
const db = new SQL({
	adapter: 'mysql',
	hostname: env.BEADS_DOLT_SERVER_HOST,
	port: Number(env.BEADS_DOLT_SERVER_PORT),
	username: env.BEADS_DOLT_SERVER_USER,
	password: env.BEADS_DOLT_PASSWORD,
	database,
	connectionTimeout: 5
});

try {
	const dir = env.BEADS_DIR;
	// Only an explicit bd init can bootstrap a newly provisioned, untouched database.
	if (process.argv[2] === '--init' && !(await db`SHOW TABLES`).length) {
		const [history] = await db`SELECT COUNT(*) AS commits FROM dolt_log`;
		if (existsSync(dir) || Number(history.commits) !== 1 || (await db`SELECT * FROM dolt_status`).length) {
			throw new Error('Refusing to initialize over existing Beads state or Dolt history');
		}
		mkdirSync(dirname(dir), { recursive: true, mode: 0o700 });
		execFileSync(`${env.HOME}/.local/lib/orb-bd`, [
			'init', '--server', '--external', '--database', database, '--prefix', 'db-studio',
			'--server-host', env.BEADS_DOLT_SERVER_HOST, '--server-port', env.BEADS_DOLT_SERVER_PORT,
			'--server-user', env.BEADS_DOLT_SERVER_USER, '--skip-agents', '--skip-hooks', '--non-interactive'
		], { cwd: dirname(dir), stdio: 'inherit' });
	}
	const [project] = await db`SELECT value FROM metadata WHERE \`key\` = '_project_id'`;
	if (!project?.value) throw new Error('Missing db_studio Beads project ID');

	const path = `${dir}/metadata.json`;
	if (existsSync(path)) {
		const prior = JSON.parse(readFileSync(path, 'utf8'));
		if (prior.dolt_mode !== 'server' || prior.dolt_database !== database || prior.project_id !== project.value) {
			throw new Error('Refusing to replace a different Beads database');
		}
	} else {
		mkdirSync(dir, { recursive: true, mode: 0o700 });
		writeFileSync(path, JSON.stringify({
			database: 'dolt', backend: 'dolt', dolt_mode: 'server',
			dolt_database: database, project_id: project.value,
			dolt_server_host: env.BEADS_DOLT_SERVER_HOST,
			dolt_server_user: env.BEADS_DOLT_SERVER_USER
		}), { flag: 'wx', mode: 0o600 });
	}
} finally {
	await db.close();
}
