package com.pixely.domain.generation;

import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.junit.jupiter.api.Test;

import java.sql.Connection;
import java.sql.Statement;

import static org.assertj.core.api.Assertions.assertThat;

/** 예전 DB(model_image_id NOT NULL)를 흉내 낸 별도 H2 에서 한 번만 풀리는지 */
class NullableModelColumnFixTest {

    @Test
    void relaxesOldNotNullColumnOnce() throws Exception {
        var ds = new DriverManagerDataSource("jdbc:h2:mem:fix-test;MODE=MySQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1", "sa", "");
        try (Connection c = ds.getConnection(); Statement st = c.createStatement()) {
            st.execute("CREATE TABLE generations (id BIGINT PRIMARY KEY, model_image_id BIGINT NOT NULL)");
        }

        assertThat(NullableModelColumnFix.apply(ds)).isTrue();
        assertThat(NullableModelColumnFix.apply(ds)).isFalse();   // 두 번째부터는 할 일이 없다

        try (Connection c = ds.getConnection(); Statement st = c.createStatement()) {
            st.execute("INSERT INTO generations (id, model_image_id) VALUES (1, NULL)");
        }
    }
}
