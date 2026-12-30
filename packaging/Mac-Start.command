#!/usr/bin/perl
# Serve one self-contained game to the loopback interface only.
use strict;
use warnings;
use IO::Socket::INET;
use FindBin;
use utf8;
binmode STDOUT, ':encoding(UTF-8)';
$| = 1;
my $file = "$FindBin::Bin/Racing-Rally.html";
open(my $in, '<:raw', $file) or die "Racing-Rally.html fehlt. Bitte zuerst das ganze ZIP entpacken.\n";
my $game = do { local $/; <$in> };
close($in);
my $server = IO::Socket::INET->new(
    LocalAddr => '127.0.0.1', LocalPort => 8765, Listen => 4,
    Proto => 'tcp', ReuseAddr => 1,
) or die "Port 8765 ist bereits belegt. Bitte einen laufenden Start zuerst beenden.\n";
my $url = 'http://127.0.0.1:8765/';
print "Racing Rally startet lokal auf diesem Mac.\n$url\nZum Beenden im Terminal Ctrl+C drücken.\n";
system('/usr/bin/open', $url) if $^O eq 'darwin';
$SIG{PIPE} = 'IGNORE';
while (my $client = $server->accept()) {
    eval {
        local $SIG{ALRM} = sub {die "timeout"};
        alarm(5);
        my $headers = '';
        while (length($headers) < 16384 && index($headers,"\r\n\r\n") == -1) {
            my $n = sysread($client, my $chunk, 2048);
            last unless $n;
            $headers .= $chunk;
        }
        if ($headers =~ m{\AGET /(?:\?[^\s]*)? HTTP/1\.[01]\r\n}
          && $headers =~ /\r\nHost: 127\.0\.0\.1:8765\r\n/i) {
            print $client "HTTP/1.1 200 OK\r\nContent-Type: text/html; charset=utf-8\r\n",
                "Cache-Control: no-store\r\nX-Frame-Options: DENY\r\n",
                "Content-Length: ", length($game), "\r\nConnection: close\r\n\r\n", $game;
        } else {
            print $client "HTTP/1.1 404 Not Found\r\nConnection: close\r\nContent-Length: 0\r\n\r\n";
        }
    };
    alarm(0);
    close($client);
}
