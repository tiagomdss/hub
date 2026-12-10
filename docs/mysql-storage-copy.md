# MySQL no storage

Instancia independente criada em 2026-10-21, a partir de uma copia logica
transacional do MySQL 8.0.46 em 172.20.10.21. A origem permanece intacta e os
sistemas existentes NAO foram redirecionados. Nao existe replicacao continua.

## Destino

- Host: 172.20.10.51; porta TCP 3306, vinculada somente ao IP interno.
- Aplicativo gerenciado no TrueNAS: mysql-storage.
- Container: ix-mysql-storage-mysql-1.
- Dados persistentes: /mnt/excelsa/svc/mysql (dataset excelsa/svc/mysql).
- Imagem MySQL 8.0.46 fixada por digest; limite 1 GiB RAM e 1 CPU.
- TLS obrigatorio; CA publica: /mnt/excelsa/svc/mysql/ca.pem.
- Certificado do servidor cobre o IP 172.20.10.51 e o nome mysql-storage.
- Eventos SQL agendados desativados para evitar execucao duplicada.

## Bancos e acessos

Foram copiados condominio_db, neeo_start, neeo_start_dev, npm_db e
roundcube_shared, com definicoes de sa@%, sa@localhost e npm_user@% e seus
grants. Os mesmos passwords de aplicacao foram preservados por suas definicoes
de autenticacao; nenhuma senha esta neste documento.

O root local da origem usa auth_socket, especifico do Ubuntu. Nao foi substituido
nem convertido. O container tem administrador root proprio, com segredo aleatorio
guardado exclusivamente no diretorio privado do storage.

hub_ntl foi importado separadamente do MySQL local 8.4. Possui usuario exclusivo
hub_ntl_app, com SELECT, INSERT, UPDATE e DELETE apenas em hub_ntl.*, exigindo TLS.
Credenciais privadas: /mnt/excelsa/backups/sql/mysql-worker21-copy/hub-credentials.json.

Para mysql2, usar host mysql-storage com DNS/hostAlias para 172.20.10.51 e
ssl.ca apontando para a CA, rejectUnauthorized=true e verifyIdentity=true.
Nao desabilitar validacao TLS. O Hub ainda precisa receber essa configuracao no
deploy; a criacao do banco nao publica automaticamente o pod ou o beta.

## Copia de seguranca e validacao

Diretorio exclusivo, root 0700:
/mnt/excelsa/backups/sql/mysql-worker21-copy

- worker21-copy.tar.gz: bancos, usuarios e grants; contem hashes de autenticacao.
- hub_ntl.sql: copia do Hub local.
- restore-complete.json: manifest e hash SHA256 do backup.
- docker-config-before.json: configuracao de Apps anterior a instalacao.
- compose.json: configuracao atual, sem senha literal.
- mysql-root.cnf / mysql-root-password: acesso administrativo privado; nao compartilhar.

Contagens das tabelas comparadas com a origem ativa: 907 de 908 coincidiram;
roundcube_shared.session diferiu. Nao e uma replica sincronizada. As nove tabelas
do Hub coincidiram; leitura, escrita com rollback, privilegios minimos e TLS foram
testados. Definicoes e grants dos tres logins de aplicacao foram comparados.

## Operacao e reversao

Consultar estado sem exibir credenciais:

```sh
docker ps --filter name=ix-mysql-storage-mysql-1
docker exec ix-mysql-storage-mysql-1 mysql --defaults-extra-file=/run/secrets/mysql-root.cnf -e 'SHOW DATABASES'
```

Parar SOMENTE a copia, preservando os arquivos:

```sh
midclt call -j app.stop mysql-storage
```

Reativar:

```sh
midclt call -j app.start mysql-storage
```

Nenhum rollback na origem e necessario: seu MySQL nao foi reconfigurado.
Nao excluir datasets, volumes ou bancos. Nao importar backups sobre instancias
com dados sem um plano de recuperacao. A equipe deve planejar o corte final,
parar escritas e fazer nova copia consistente antes de migrar sistemas ativos.
Antes de uso em producao, verificar regras de firewall, backups recorrentes e
renovacao do certificado TLS (validade de um ano), e dimensionar recursos para a carga.
