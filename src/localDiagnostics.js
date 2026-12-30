'use strict';

const localDiagnosticsFormat='VLSI.local-diagnostics/1';
const localDiagnosticsReport='VLSI.local-diagnostics-report/1';
const localFaults={
 'export.busy':['export','Дождитесь завершения текущей выгрузки.|Wait for the current export to finish.|请等待当前导出完成。'],
 'export.cancelled':['export','Повторите выгрузку и выберите файл назначения.|Start the export again and select a destination.|重新导出并选择目标文件。'],
 'export.permissions':['export','Выберите каталог с правом записи.|Choose a writable folder.|请选择可写目录。'],
 'solver.unavailable':['solver','Проверьте доступность среды решателя.|Check whether the solver environment is available.|检查求解器环境是否可用。'],
 'solver.memory':['solver','Уменьшите сетку или включите компактный режим.|Reduce the mesh or enable compact mode.|减小网格或启用精简模式。'],
 'update.recovery':['update','Закройте программу и повторно запустите тот же установщик.|Close the application and rerun the same installer.|关闭程序并重新运行同一安装程序。']
};

function collectLocalDiagnostics(raw){
 const {read,check}=typeof module==='undefined'?reliabilityInput:require('./reliabilityInput');
 const data=read(raw,localDiagnosticsFormat,localDiagnosticsReport,'conditions',48000);
 const {platform,architecture,version,compact,memoryMiB,logicalCpus,code,source}=data;
 check(['windows','linux','browser'].includes(platform),'platform');
 check(['x64','arm64','unknown'].includes(architecture),'architecture');
 check(typeof version==='string'&&/^\d{1,4}(?:\.\d{1,4}){2}$/.test(version),'version');
 check(typeof compact==='boolean','compact');
 check(memoryMiB===null||Number.isInteger(memoryMiB)&&memoryMiB>0&&memoryMiB<=2**30,'memoryMiB');
 check(logicalCpus===null||Number.isInteger(logicalCpus)&&logicalCpus>0&&logicalCpus<=65536,'logicalCpus');
 check(Object.hasOwn(localFaults,code),'code');
 check(['example','desktop','browser'].includes(source),'source');
 const conditions={format:localDiagnosticsFormat,platform,architecture,version,compact,memoryMiB,logicalCpus,code,source};
 return {format:localDiagnosticsReport,conditions,operation:localFaults[code][0]};
}

if(typeof module!=='undefined')module.exports={collectLocalDiagnostics};
