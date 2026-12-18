import { dashboardTools } from './dashboard.tools.js';
import { candidateTools } from './candidate.tools.js';
import { resumeTools } from './resume.tools.js';
import { memberTools } from './member.tools.js';
import { jdTools } from './jdMatcher.tools.js';
import { onlineTestTools } from './onlineTest.tools.js';
import { talentRadarTools } from './talentRadar.tools.js';
import { pipelineTools } from './hiringPipeline.tools.js';
import { messagingTools } from './messaging.tools.js';
import { reportTools } from './reports.tools.js';

export const allTools = [
  ...dashboardTools, ...candidateTools, ...resumeTools, ...memberTools, ...jdTools,
  ...onlineTestTools, ...talentRadarTools, ...pipelineTools, ...messagingTools, ...reportTools,
];

const names = allTools.map((t) => t.name);
const dup = names.find((n, i) => names.indexOf(n) !== i);
if (dup) throw new Error(`Duplicate MCP tool name: ${dup}`);
