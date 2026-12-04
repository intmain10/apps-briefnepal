<?php
declare(strict_types=1);

return [
    'display link has no scheme and uses the Cardly domain' => function (): void {
        assert_same('cardly.briefnepal.com/abc-1234', cardly_display_link('abc-1234'));
    },
];
