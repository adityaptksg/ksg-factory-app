# Lists this PC's LAN IPv4 addresses (loopback and link-local 169.254.x.x excluded).
# Used by Start-Factory-App.bat and scripts\setup-https.bat.
#   -IpOnly   one bare IP per line (for mkcert)
#   default   "IP<TAB>adapter name" per line
param([switch]$IpOnly)

$ips = Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue |
    Where-Object { $_.IPAddress -notmatch '^(127\.|169\.254\.)' -and $_.AddressState -eq 'Preferred' } |
    Sort-Object InterfaceMetric

foreach ($ip in $ips) {
    if ($IpOnly) { $ip.IPAddress } else { "$($ip.IPAddress)`t$($ip.InterfaceAlias)" }
}
