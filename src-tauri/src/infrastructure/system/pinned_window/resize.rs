use super::backend::is_pinned_window_label;

/// One bridge call and one native frame update keep the image centered while zooming.
#[tauri::command]
pub fn resize_pinned_window(
    window: tauri::WebviewWindow,
    width: f64,
    height: f64,
    bottom_inset: f64,
    previous_bottom_inset: f64,
    position_remainder: [f64; 2],
) -> Result<[f64; 2], String> {
    if !is_pinned_window_label(window.label()) {
        return Err("Only pinned windows can be resized here".into());
    }
    if ![width, height, bottom_inset, previous_bottom_inset]
        .iter()
        .all(|v| v.is_finite())
        || !(1.0..=8192.0).contains(&width)
        || !(1.0..=8192.0).contains(&height)
        || !(0.0..height).contains(&bottom_inset)
        || !(0.0..=102.0).contains(&previous_bottom_inset)
        || !position_remainder
            .iter()
            .all(|v| v.is_finite() && v.abs() < 1.0)
    {
        return Err("Invalid pinned window dimensions".into());
    }

    #[cfg(target_os = "macos")]
    {
        let _main_thread = objc2::MainThreadMarker::new()
            .ok_or("Pinned window resizing must run on the main thread")?;
        let pointer = window.ns_window().map_err(|e| e.to_string())?;
        let native = unsafe { pointer.cast::<objc2_app_kit::NSWindow>().as_ref() }
            .ok_or("Pinned window has no NSWindow")?;
        let mut frame = native.frame();
        let (dx, dy) = centered_offset(
            frame.size.width,
            frame.size.height,
            width,
            height,
            previous_bottom_inset,
            bottom_inset,
        );
        frame.origin.x += dx + position_remainder[0];
        // AppKit's origin is at the bottom-left; keep the image above the dock fixed.
        frame.origin.y += position_remainder[1] - dy - height + frame.size.height;
        frame.size = objc2_foundation::NSSize::new(width, height);
        native.setFrame_display(frame, false);
        // AppKit snaps even Retina window origins to whole points. Carry the fraction
        // into the next resize so repeated zooming does not make the image drift.
        let actual = native.frame();
        Ok(position_rounding_remainder(
            [frame.origin.x, frame.origin.y],
            [actual.origin.x, actual.origin.y],
        ))
    }
    #[cfg(not(target_os = "macos"))]
    {
        let scale = window.scale_factor().map_err(|e| e.to_string())?;
        let position = window.outer_position().map_err(|e| e.to_string())?;
        let size = window.outer_size().map_err(|e| e.to_string())?;
        let (dx, dy) = centered_offset(
            size.width as f64,
            size.height as f64,
            width * scale,
            height * scale,
            previous_bottom_inset * scale,
            bottom_inset * scale,
        );
        let desired = [
            position.x as f64 + dx + position_remainder[0],
            position.y as f64 + dy + position_remainder[1],
        ];
        let x = desired[0].round() as i32;
        let y = desired[1].round() as i32;
        #[cfg(target_os = "windows")]
        {
            use windows::Win32::UI::WindowsAndMessaging::{
                SetWindowPos, SWP_NOACTIVATE, SWP_NOZORDER,
            };
            let handle = window.hwnd().map_err(|e| e.to_string())?;
            unsafe {
                SetWindowPos(
                    windows::Win32::Foundation::HWND(handle.0 as isize),
                    None,
                    x,
                    y,
                    (width * scale).round() as i32,
                    (height * scale).round() as i32,
                    SWP_NOACTIVATE | SWP_NOZORDER,
                )
                .map_err(|e| e.to_string())?;
            }
        }
        #[cfg(not(target_os = "windows"))]
        {
            window
                .set_size(tauri::LogicalSize::new(width, height))
                .map_err(|e| e.to_string())?;
            window
                .set_position(tauri::PhysicalPosition::new(x, y))
                .map_err(|e| e.to_string())?;
        }
        Ok(position_rounding_remainder(desired, [x as f64, y as f64]))
    }
}

fn position_rounding_remainder(desired: [f64; 2], actual: [f64; 2]) -> [f64; 2] {
    // Keep only subpixel rounding, not repositioning imposed by the window manager.
    [
        (desired[0] - actual[0]).fract(),
        (desired[1] - actual[1]).fract(),
    ]
}

fn centered_offset(
    old_width: f64,
    old_height: f64,
    width: f64,
    height: f64,
    old_inset: f64,
    inset: f64,
) -> (f64, f64) {
    (
        (old_width - width) / 2.0,
        (old_height - old_inset - height + inset) / 2.0,
    )
}

#[cfg(test)]
mod tests {
    use super::{centered_offset, position_rounding_remainder};

    #[test]
    fn repeated_zoom_does_not_accumulate_native_position_rounding() {
        for scale in [1.0, 1.5, 2.0] {
            let mut origin = [400.0, 227.0];
            let mut size = [900.0 * scale, 702.0 * scale];
            let center = [origin[0] + size[0] / 2.0, origin[1] + size[1] / 2.0];
            let mut remainder = [0.0, 0.0];
            for step in (1..=60).chain((0..60).rev()) {
                let next_size = [
                    (900.0 + 3.0 * step as f64) * scale,
                    (702.0 + step as f64) * scale,
                ];
                let (dx, dy) = centered_offset(
                    size[0],
                    size[1],
                    next_size[0],
                    next_size[1],
                    102.0 * scale,
                    102.0 * scale,
                );
                let desired = [origin[0] + dx + remainder[0], origin[1] + dy + remainder[1]];
                origin = [desired[0].floor(), desired[1].floor()];
                remainder = position_rounding_remainder(desired, origin);
                size = next_size;
                assert!((origin[0] + size[0] / 2.0 - center[0]).abs() < 1.0);
                assert!((origin[1] + size[1] / 2.0 - center[1]).abs() < 1.0);
            }
            assert_eq!(origin, [400.0, 227.0]);
        }
    }

    #[test]
    fn resizing_preserves_image_center_across_dock_changes_and_display_scales() {
        for scale in [1.0, 1.5, 2.0] {
            let offset = |w, h, nw, nh, old, new| {
                centered_offset(
                    w * scale,
                    h * scale,
                    nw * scale,
                    nh * scale,
                    old * scale,
                    new * scale,
                )
            };
            assert_eq!(
                offset(300.0, 200.0, 360.0, 302.0, 0.0, 102.0),
                (-30.0 * scale, 0.0)
            );
            assert_eq!(
                offset(360.0, 302.0, 600.0, 502.0, 102.0, 102.0),
                (-120.0 * scale, -100.0 * scale)
            );
            assert_eq!(offset(600.0, 502.0, 600.0, 400.0, 102.0, 0.0), (0.0, 0.0));
        }
    }
}
