#!/bin/bash
#
# Compiles each test program under tests/, runs it on both the host JVM and kopiluwak,
# and diffs the two outputs. Requires node and a JDK (javac 9+, for indified string concat).
#
# Usage: ./runtests.sh [name-filter]
#
cd "$(dirname "$0")"
pass=0; fail=0
for d in tests/t*/; do
	name=$(basename "$d")
	if [ -n "$1" ] && [[ "$name" != *"$1"* ]]; then continue; fi
	(cd "$d" && javac *.java) || { echo "COMPILE FAILED: $name"; fail=$((fail+1)); continue; }
	expected=$(cd "$d" && timeout 20 java T 2>/dev/null)
	actual=$(timeout 300 node run.js "$d" 2>"/tmp/kopiluwak-$name.err")
	if [ "$expected" == "$actual" ]; then
		echo "PASS $name"
		pass=$((pass+1))
	else
		echo "FAIL $name (VM log: /tmp/kopiluwak-$name.err)"
		diff <(echo "$expected") <(echo "$actual") | head -20 | sed 's/^/    /'
		fail=$((fail+1))
	fi
done
echo "== $pass passed, $fail failed =="
[ $fail -eq 0 ]
