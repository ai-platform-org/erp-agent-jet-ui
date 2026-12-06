cd ~/projects/erp-agent-jet-ui/apps

npx --yes @oracle/ojet-cli@16.1.0 create erp-agent-jet-ui \
  --template=basic-vdom

cd ~/projects/erp-agent-jet-ui/apps/erp-agent-jet-ui

npm install

npx ojet build

npx ojet serve
