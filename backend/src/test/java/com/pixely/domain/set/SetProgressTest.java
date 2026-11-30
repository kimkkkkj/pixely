package com.pixely.domain.set;

import org.junit.jupiter.api.Test;

import java.util.List;

import static com.pixely.domain.generation.GenerationStatus.*;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class SetProgressTest {

    @Test
    void anyRunningShotKeepsTheSetProcessing() {
        assertThat(SetProgress.of(List.of(DONE, PENDING, FAILED)).status()).isEqualTo(SetStatus.PROCESSING);
        assertThat(SetProgress.of(List.of(PROCESSING)).status()).isEqualTo(SetStatus.PROCESSING);
    }

    @Test
    void finishedSetsAreDonePartialOrFailed() {
        assertThat(SetProgress.of(List.of(DONE, DONE)).status()).isEqualTo(SetStatus.DONE);
        assertThat(SetProgress.of(List.of(DONE, FAILED)).status()).isEqualTo(SetStatus.PARTIAL);
        assertThat(SetProgress.of(List.of(FAILED, FAILED)).status()).isEqualTo(SetStatus.FAILED);
    }

    @Test
    void countsAddUp() {
        SetProgress p = SetProgress.of(List.of(DONE, FAILED, PENDING, PROCESSING));
        assertThat(p.total()).isEqualTo(4);
        assertThat(p.done()).isEqualTo(1);
        assertThat(p.failed()).isEqualTo(1);
        assertThat(p.running()).isEqualTo(2);
    }

    @Test
    void impossibleCountsAreRejected() {
        assertThatThrownBy(() -> new SetProgress(2, 2, 1)).isInstanceOf(IllegalArgumentException.class);
    }
}
