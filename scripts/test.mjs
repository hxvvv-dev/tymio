import {build} from 'esbuild';
import {mkdir} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
await mkdir('work',{recursive:true});
await build({entryPoints:['lib/tempo-types.ts','lib/assistant.ts','lib/mio-action-client.ts','lib/calendar-export.ts','lib/mail-domain.ts','lib/daily-domain.ts'],outdir:'work/tests',bundle:true,platform:'node',format:'esm',outExtension:{'.js':'.mjs'}});
const result=spawnSync(process.execPath,['--test','tests/domain.mjs','tests/mail-domain.mjs','tests/mail-assistant-locale.mjs','tests/daily-domain.mjs','tests/assistant-conversation.mjs','tests/assistant-route.mjs','tests/assistant-tools.mjs','tests/mio-action-client.mjs','tests/mail-rescan.mjs','tests/offers-event-notes.mjs','tests/free-calendar-conflicts.mjs','tests/onboarding.mjs','tests/business.mjs','tests/business-mio.mjs','tests/business-account.mjs','tests/business-recovery.mjs','tests/business-transfer.mjs','tests/calendar-privacy.mjs','tests/request-body.mjs'],{stdio:'inherit'});
process.exitCode=result.status??1;
