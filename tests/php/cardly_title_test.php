<?php
declare(strict_types=1);

return [
    'title ends with the Cardly brand only' => function (): void {
        assert_same('Sign in · Cardly', cardly_title('Sign in'));
    },
];
