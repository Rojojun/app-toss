package com.rojojun.familyshare.household;

import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import java.sql.DriverManager;
import java.util.UUID;
import static org.assertj.core.api.Assertions.assertThat;

/** Only a generated schema on the explicitly supplied disposable test DB is touched. */
@EnabledIfEnvironmentVariable(named = "POSTGRES_TEST_URL", matches = "jdbc:postgresql:.*")
class PostgresHouseholdUpgradeTest {
    @Test
    void upgradesV1WithoutChangingLegacyInvitationsItemsOrHistory() throws Exception {
        String schema = "upgrade_" + UUID.randomUUID().toString().replace("-", "");
        String base = System.getenv("POSTGRES_TEST_URL");
        String url = base + (base.contains("?") ? "&" : "?") + "currentSchema=" + schema;
        String user = System.getenv().getOrDefault("POSTGRES_TEST_USER", "postgres");
        String password = System.getenv().getOrDefault("POSTGRES_TEST_PASSWORD", "postgres");
        UUID actor = UUID.randomUUID(), house = UUID.randomUUID(), item = UUID.randomUUID();
        var v1 = Flyway.configure().dataSource(url, user, password).schemas(schema).defaultSchema(schema).target("1").load();
        try {
            v1.migrate();
            try (var connection = DriverManager.getConnection(url, user, password); var sql = connection.createStatement()) {
                sql.execute("insert into app_user(id,\"익명 유저 키\",\"유저 상태\") values ('"+actor+"','legacy','ACTIVE')");
                sql.execute("insert into household(id,created_by,name) values ('"+house+"','"+actor+"','기존 공간')");
                sql.execute("insert into household_member(household_id,user_id,joined_at,nickname,role) values ('"+house+"','"+actor+"',now(),'나','OWNER')");
                sql.execute("insert into invitation(id,household_id,token_hash,max_uses,used_count,expires_at,version) values ('"+UUID.randomUUID()+"','"+house+"','legacy-token',3,0,now()+interval '1 day',0)");
                sql.execute("insert into item(id,household_id,name,category,unit,quantity,low_stock_threshold,version) values ('"+item+"','"+house+"','치약','TOILETRIES','개',5,1,0)");
                sql.execute("insert into stock_change(id,item_id,actor_user_id,actor_nickname,before_quantity,after_quantity) values ('"+UUID.randomUUID()+"','"+item+"','"+actor+"','나',6,5)");
            }
            var latest = Flyway.configure().dataSource(url, user, password).schemas(schema).defaultSchema(schema).load();
            assertThat(latest.migrate().migrationsExecuted).isEqualTo(2);
            assertThat(latest.validateWithResult().validationSuccessful).isTrue();
            assertThat(latest.migrate().migrationsExecuted).isZero();
            try (var connection = DriverManager.getConnection(url, user, password); var sql = connection.createStatement()) {
                try (var rows = sql.executeQuery("select household_type from household")) { rows.next(); assertThat(rows.getString(1)).isEqualTo("FAMILY"); }
                try (var rows = sql.executeQuery("select quantity from item")) { rows.next(); assertThat(rows.getInt(1)).isEqualTo(5); }
                try (var rows = sql.executeQuery("select count(*) from stock_change")) { rows.next(); assertThat(rows.getInt(1)).isEqualTo(1); }
                try (var rows = sql.executeQuery("select revoked_at,invalidation_reason from invitation")) { rows.next(); assertThat(rows.getTimestamp(1)).isNull(); assertThat(rows.getString(2)).isNull(); }
            }
        } finally {
            try (var connection = DriverManager.getConnection(base, user, password); var sql = connection.createStatement()) {
                sql.execute("drop schema if exists " + schema + " cascade");
            }
        }
    }
}
