param([string]$BrowserIds,[int]$Seconds=8)
$ErrorActionPreference='Stop'
$ids = @($BrowserIds.Split(',') | ForEach-Object {[int]$_})
$category = [Diagnostics.PerformanceCounterCategory]::new('GPU Engine')
$pattern = '^pid_(' + ($ids -join '|') + ')_'
function Snapshot {
    $counters = $category.ReadCategory()['Utilization Percentage']
    $gpu = @{}
    foreach($sample in $counters.Values){
        if($sample.InstanceName -match $pattern){
            $gpu[$sample.InstanceName]=[double]$sample.Sample.RawValue
        }
    }
    $procs = @(Get-Process -Id $ids -ErrorAction SilentlyContinue)
    [pscustomobject]@{
        tick=[Diagnostics.Stopwatch]::GetTimestamp()
        cpu=($procs | Measure-Object CPU -Sum).Sum
        memory=($procs | Measure-Object WorkingSet64 -Sum).Sum/1MB
        gpu=$gpu
        count=$procs.Count
    }
}
$prev=Snapshot
[Console]::WriteLine('READY')
$rows=for($i=0;$i -lt $Seconds;$i++){
    Start-Sleep -Milliseconds 950
    $cur=Snapshot
    $dt=($cur.tick-$prev.tick)/[Diagnostics.Stopwatch]::Frequency
    $engines=@{}
    foreach($k in $cur.gpu.Keys){
        if(!$prev.gpu.ContainsKey($k)){continue}
        $engine=$k -replace '^pid_[0-9]+_',''
        $engines[$engine]+=[Math]::Max(0,($cur.gpu[$k]-$prev.gpu[$k])/1e5/$dt)
    }
    $peak=($engines.Values|Measure-Object -Maximum).Maximum
    [pscustomobject]@{seconds=$dt;cpuPct=100*($cur.cpu-$prev.cpu)/$dt/[Environment]::ProcessorCount;workingMiB=$cur.memory;busyEnginePct=$peak;gpuCounters=$engines.Count;processes=$cur.count}
    $prev=$cur
}
[Console]::WriteLine((ConvertTo-Json -InputObject @($rows) -Compress))
