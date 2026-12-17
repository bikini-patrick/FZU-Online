# Run in the game directory. Use one group at a time when measuring on a low-memory host.
param([ValidateSet('A','B','All')][string]$Group='All',[string[]]$Only)
$ErrorActionPreference='Stop'
$PSNativeCommandUseErrorActionPreference=$false
Set-Location -LiteralPath (Split-Path -Parent $PSScriptRoot)
$groups=@{
  A=@('batches29','packs28','browser','day22','campus22','social24','entrance','looks','rider','rooms22','errands22','lighting24','pets22','scenery_render','guide22','actors33','look33','game33','community33')
  B=@('lighting29','comms26','terrain28','fitting28','interiors26','lighting23','together25','living26','bike-test','flag','shuttle22','avatars24','sports26','rig25','signs23','signs23-touch','invite26','brake25','body28','face28','rooms30','focus33')
}
$suites=if($Only){$Only}elseif($Group -eq 'All'){$groups.A+$groups.B}else{$groups[$Group]}
$log="checks/reg33-$Group.log"
$failed=0
$env:FZU_TEST_LAN='1'
$env:FZU_COMMS_SHOTS='1'
Set-Content -LiteralPath $log -Value "V3.3 $Group"
foreach($suite in $suites){
  if($suite -notin ($groups.A+$groups.B)){throw "Unknown check $suite"}
  $arguments=@()
  $target=$suite
  if($suite -in @('packs28','terrain28','rooms30')){$arguments=@('--shots')}
  if($suite -eq 'signs23-touch'){$target='signs23';$arguments=@('--touch')}
  $started=Get-Date
  node "checks/$target.mjs" @arguments *> "checks/$suite.log"
  $result=$LASTEXITCODE
  $elapsed=[int]((Get-Date)-$started).TotalSeconds
  Add-Content -LiteralPath $log -Value "$suite exit=$result seconds=$elapsed"
  if($result -ne 0){
    $failed++
    Get-Content -LiteralPath "checks/$suite.log" -Tail 9
  }
}
Write-Output "Failed $failed of $($suites.Count)"
exit $failed
